import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import ExcelJS from 'exceljs';
import type {
  AuthenticatedUser,
  ImportCommitInput,
  ImportCommitResult,
  ImportIssue,
  ImportOrderRow,
  ImportPaymentRow,
  ImportPreview,
  ImportSheetPreview,
} from '@orders/shared';
import { LIMITS, isHalfStep, lineCents } from '@orders/shared';
import { fromDate, toDate, todayMaceio } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { registerPayment } from '../payments/ledger';
import { inferPriceTiers } from './price-inference';
import { fold, normalizeCell, parseGrid, toIso, type RawSheet } from './sheet-parser';

interface ProductRow {
  id: string;
  name: string;
  active: boolean;
  currentPriceCents: number;
}

/** Headers the admin uses in the sheet that are not the product name. */
const ALIAS: Record<string, string> = {
  homb: 'hamburguer',
  hamb: 'hamburguer',
  hambu: 'hamburguer',
  burger: 'hamburguer',
  dog: 'cachorro',
  hotdog: 'cachorro',
  cq: 'cachorro',
};

function matchProduct(header: string, products: ProductRow[]): ProductRow | null {
  const full = fold(header);
  const byName = products.filter((p) => fold(p.name) === full);
  if (byName.length) return byName.find((p) => p.active) ?? byName[0];

  const letters = full.replace(/[^a-z]/g, '');
  const token = ALIAS[letters] ?? letters;
  if (token.length < 3) return null;
  const hits = products.filter((p) =>
    fold(p.name)
      .split(/[^a-z]+/)
      .some((w) => w.length >= 3 && w.startsWith(token)),
  );
  const active = hits.filter((p) => p.active);
  if (active.length === 1) return active[0];
  return hits.length === 1 ? hits[0] : null;
}

const norm = (s: string) =>
  fold(s)
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ');

@Injectable()
export class ImportsService {
  constructor(private readonly prisma: PrismaService) {}

  private async readWorkbook(file: Express.Multer.File): Promise<ExcelJS.Workbook> {
    const wb = new ExcelJS.Workbook();
    try {
      if (/\.csv$/i.test(file.originalname)) {
        await wb.csv.read(Readable.from(file.buffer));
      } else {
        await wb.xlsx.load(file.buffer as unknown as ExcelJS.Buffer);
      }
    } catch {
      throw new BadRequestException('Não foi possível ler o arquivo. Envie um .xlsx ou .csv.');
    }
    if (wb.worksheets.length === 0) throw new BadRequestException('O arquivo não tem abas.');
    return wb;
  }

  /**
   * `customerId` pins the import to ONE customer (used from the customer's own page): the
   * match, the opening-balance check and the duplicate check all refer to it, whatever name
   * the sheet carries.
   */
  async preview(file: Express.Multer.File, customerId?: string): Promise<ImportPreview> {
    const wb = await this.readWorkbook(file);
    const [products, customers] = await Promise.all([
      this.prisma.product.findMany({
        select: { id: true, name: true, active: true, currentPriceCents: true },
      }),
      this.prisma.customer.findMany({ select: { id: true, name: true, active: true } }),
    ]);

    const forced = customerId ? customers.find((c) => c.id === customerId) : undefined;
    if (customerId && !forced) throw new NotFoundException('Cliente não encontrado');

    const sheets: ImportSheetPreview[] = [];
    for (const ws of wb.worksheets) {
      const rowCount = Math.min(ws.rowCount, 5000);
      const colCount = Math.min(ws.columnCount, 40);
      const raw = parseGrid(
        (r, c) => {
          const cell = ws.getCell(r, c);
          // Merged cells repeat the master's value: only the master counts.
          if (cell.isMerged && cell.master !== cell) return null;
          return normalizeCell(cell.value);
        },
        rowCount,
        colCount,
      );
      sheets.push(await this.buildSheet(ws.name, raw, products, customers, forced));
    }
    return { fileName: file.originalname, sheets };
  }

  private async buildSheet(
    sheetName: string,
    raw: RawSheet,
    products: ProductRow[],
    customers: { id: string; name: string; active: boolean }[],
    forced?: { id: string; name: string; active: boolean },
  ): Promise<ImportSheetPreview> {
    const base: ImportSheetPreview = {
      sheetName,
      recognized: raw.recognized,
      customerName: raw.customerName,
      customerMatch: null,
      customerHasOpeningBalance: false,
      products: [],
      orders: [],
      payments: [],
      priceTiers: [],
      openingBalance: null,
      sheetBalance: {
        ordersCents: raw.balance.ordersCents,
        previousCents: raw.balance.previousCents,
        paidCents: raw.balance.paidCents,
        totalCents: raw.balance.totalCents,
        quantityByProduct: {},
      },
      ignoredRows: [],
      issues: raw.warnings.map((message) => ({ level: 'warning', message })),
    };
    if (!raw.recognized) {
      base.issues.push({
        level: 'warning',
        message: 'Aba fora do layout esperado (cabeçalho "No / Data do Pedido" não encontrado).',
      });
      return base;
    }
    const issue = (level: ImportIssue['level'], message: string) =>
      base.issues.push({ level, message });
    if (!raw.customerName) issue('error', 'Nome do cliente não encontrado (linha "CLIENTE").');

    // Product columns -> products.
    const productOf = new Map<number, ProductRow>();
    for (const pc of raw.productColumns) {
      const p = matchProduct(pc.header, products);
      if (p) productOf.set(pc.column, p);
      else issue('error', `Coluna "${pc.header}" não corresponde a nenhum produto cadastrado.`);
      base.products.push({
        header: pc.header,
        productId: p?.id ?? null,
        productName: p?.name ?? null,
      });
    }
    for (const [col, total] of raw.quantityTotals) {
      const p = productOf.get(col);
      if (p) base.sheetBalance.quantityByProduct[p.id] = total;
    }

    // Customer in the system.
    const wanted = raw.customerName ? norm(raw.customerName) : '';
    const matches = customers.filter((c) => norm(c.name) === wanted);
    const match = forced ?? matches.find((c) => c.active) ?? matches[0];
    if (match) {
      base.customerMatch = { id: match.id, name: match.name };
      base.customerHasOpeningBalance =
        (await this.prisma.order.count({
          where: { customerId: match.id, type: 'OPENING_BALANCE' },
        })) > 0;
    }

    // Orders: dates and items.
    const today = todayMaceio();
    let lastYear = Number(today.slice(0, 4));
    const inferable: {
      idx: number;
      no: number;
      totalCents: number;
      items: ImportOrderRow['items'];
    }[] = [];
    const orders: ImportOrderRow[] = [];
    for (const o of raw.orders) {
      const items = o.quantities.flatMap((q) => {
        const p = productOf.get(q.column);
        return p ? [{ productId: p.id, quantity: q.quantity }] : [];
      });
      if (items.length === 0 && (o.totalCents ?? 0) === 0) {
        base.ignoredRows.push({
          row: o.row,
          reason: `Linha ${o.row} (nº ${o.no}) sem itens e com valor zero: parece uma anotação, não um pedido.`,
        });
        continue;
      }
      const issues: ImportIssue[] = [];
      let date: string | null = null;
      if (!o.date) {
        issues.push({ level: 'error', message: 'Data do pedido ilegível.' });
      } else {
        if (o.date.year === null) {
          issues.push({ level: 'warning', message: `Ano ausente: usado ${lastYear}.` });
        } else {
          lastYear = o.date.year;
        }
        date = toIso(o.date.year ?? lastYear, o.date.month, o.date.day);
      }
      if (items.some((i) => !isHalfStep(i.quantity))) {
        issues.push({ level: 'error', message: 'Quantidade inválida (use múltiplos de 0,5).' });
      }
      if (items.length === 0) issues.push({ level: 'error', message: 'Pedido sem itens.' });
      if (o.totalCents === null) issues.push({ level: 'error', message: 'Valor total ausente.' });
      orders.push({
        no: o.no,
        row: o.row,
        date,
        sheetTotalCents: o.totalCents,
        items,
        note: o.note ? o.note.slice(0, LIMITS.orderNotes) : null,
        tier: -1,
        duplicate: false,
        issues,
      });
      if (items.length > 0 && o.totalCents !== null && o.totalCents > 0) {
        inferable.push({ idx: orders.length - 1, no: o.no, totalCents: o.totalCents, items });
      }
    }

    // Price lists (tiers).
    const currentPrices = Object.fromEntries(products.map((p) => [p.id, p.currentPriceCents]));
    const { tiers, tierOf } = inferPriceTiers(inferable, currentPrices);
    base.priceTiers = tiers;
    inferable.forEach((o, k) => (orders[o.idx].tier = tierOf[k]));
    // Orders that could not be priced still need a tier: use (or create) the system one.
    const needsFallback = orders.filter((o) => o.tier === -1);
    if (needsFallback.length > 0) {
      let sys = base.priceTiers.findIndex((t) => t.source === 'system');
      if (sys === -1) {
        const ids = [...new Set(orders.flatMap((o) => o.items.map((i) => i.productId)))];
        base.priceTiers.push({
          prices: Object.fromEntries(ids.map((id) => [id, currentPrices[id] ?? 0])),
          firstNo: needsFallback[0].no,
          lastNo: needsFallback[needsFallback.length - 1].no,
          count: 0,
          source: 'system',
        });
        sys = base.priceTiers.length - 1;
      }
      for (const o of needsFallback) {
        o.tier = sys;
        base.priceTiers[sys].count++;
      }
    }

    // Duplicates against what the system already has for this customer.
    if (match) {
      const existing = await this.prisma.order.findMany({
        where: { customerId: match.id, type: 'REGULAR', deliveryStatus: { not: 'CANCELED' } },
        select: { deliveryDate: true, totalCents: true },
      });
      const seen = new Map<string, number>();
      for (const e of existing) {
        const k = `${fromDate(e.deliveryDate)}|${e.totalCents}`;
        seen.set(k, (seen.get(k) ?? 0) + 1);
      }
      for (const o of orders) {
        const k = `${o.date}|${o.sheetTotalCents}`;
        const n = seen.get(k) ?? 0;
        if (o.date && n > 0) {
          o.duplicate = true;
          seen.set(k, n - 1);
          o.issues.push({
            level: 'warning',
            message: 'Já existe um pedido deste cliente nesta data e com este valor.',
          });
        }
      }
    }
    base.orders = orders;

    // Payments: the sheet often omits the year ("14/05").
    const orderDates = orders.flatMap((o) => (o.date ? [o.date] : [])).sort();
    let year = Number((orderDates[0] ?? today).slice(0, 4));
    let prev: [number, number] | null = null;
    const payments: ImportPaymentRow[] = [];
    for (const p of raw.payments) {
      const issues: ImportIssue[] = [];
      let inferred = false;
      let y = p.date.year;
      if (y === null) {
        inferred = true;
        if (
          prev &&
          (p.date.month < prev[0] || (p.date.month === prev[0] && p.date.day < prev[1]))
        ) {
          year++;
        }
        y = year;
      } else {
        year = y;
      }
      prev = [p.date.month, p.date.day];
      const date = toIso(y, p.date.month, p.date.day);
      if (date > today) issues.push({ level: 'warning', message: 'Pagamento com data futura.' });
      payments.push({
        row: p.row,
        date,
        dateInferred: inferred,
        amountCents: p.amountCents,
        issues,
      });
    }
    base.payments = payments;

    // "Total Anterior" -> opening balance, the day before the first movement.
    const prevCents = raw.balance.previousCents;
    if (prevCents && prevCents > 0) {
      const first = [...orderDates, ...payments.map((p) => p.date)].sort()[0] ?? today;
      const ref = fromDate(new Date(toDate(first).getTime() - 86_400_000));
      base.openingBalance = { amountCents: prevCents, referenceDate: ref };
    }

    if (orders.length === 0 && payments.length === 0 && !base.openingBalance) {
      issue('error', 'Nada para importar: nenhum pedido, pagamento ou saldo anterior.');
    }
    return base;
  }

  async commit(dto: ImportCommitInput, user: AuthenticatedUser): Promise<ImportCommitResult> {
    const productIds = [...new Set(dto.orders.flatMap((o) => o.items.map((i) => i.productId)))];
    const found = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true },
    });
    if (found.length !== productIds.length) throw new BadRequestException('Produto não encontrado');

    // The total is always computed here; it must equal what the admin reviewed.
    const orders = [...dto.orders]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((o) => {
        const totalCents = o.items.reduce((s, i) => s + lineCents(i.quantity, i.unitPriceCents), 0);
        if (totalCents !== o.expectedTotalCents) {
          throw new BadRequestException(
            `Pedido de ${o.date.split('-').reverse().join('/')}: o total calculado não confere com o revisado. Refaça a pré-visualização.`,
          );
        }
        return { ...o, totalCents, id: randomUUID() };
      });
    const payments = [...dto.payments].sort((a, b) => a.date.localeCompare(b.date));

    return this.prisma.$transaction(
      async (tx) => {
        let customerId: string;
        let customerName: string;
        let customerCreated = false;
        if (dto.customer.mode === 'existing') {
          const c = await tx.customer.findUnique({ where: { id: dto.customer.id } });
          if (!c) throw new BadRequestException('Cliente não encontrado');
          if (!c.active) throw new BadRequestException('Cliente inativo');
          customerId = c.id;
          customerName = c.name;
        } else {
          const c = await tx.customer.create({ data: { name: dto.customer.name } });
          customerId = c.id;
          customerName = c.name;
          customerCreated = true;
        }

        if (dto.openingBalance) {
          if (await tx.order.findFirst({ where: { customerId, type: 'OPENING_BALANCE' } })) {
            throw new ConflictException('Este cliente já tem saldo anterior cadastrado');
          }
          await tx.order.create({
            data: {
              type: 'OPENING_BALANCE',
              customerId,
              createdById: user.id,
              deliveryDate: toDate(dto.openingBalance.referenceDate),
              deliveryStatus: 'DELIVERED',
              paymentMethod: 'ON_CREDIT',
              totalCents: dto.openingBalance.amountCents,
              notes: 'Importado da planilha',
            },
          });
        }

        if (orders.length > 0) {
          await tx.order.createMany({
            data: orders.map((o) => ({
              id: o.id,
              customerId,
              createdById: user.id,
              deliveryDate: toDate(o.date),
              deliveryStatus: 'DELIVERED' as const,
              paymentMethod: 'ON_CREDIT' as const,
              totalCents: o.totalCents,
              notes: o.note ? `Importado da planilha. ${o.note}` : 'Importado da planilha',
            })),
          });
          await tx.orderItem.createMany({
            data: orders.flatMap((o) =>
              o.items.map((i) => ({
                orderId: o.id,
                productId: i.productId,
                quantity: i.quantity,
                unitPriceCents: i.unitPriceCents,
              })),
            ),
          });
        }

        for (const p of payments) {
          await registerPayment(tx, {
            customerId,
            amountCents: p.amountCents,
            paidOn: p.date,
            method: dto.paymentMethod,
            notes: 'Importado da planilha',
            createdById: user.id,
          });
        }

        return {
          customerId,
          customerName,
          customerCreated,
          ordersCreated: orders.length,
          paymentsCreated: payments.length,
          openingBalanceCreated: !!dto.openingBalance,
        };
      },
      // Many sequential round-trips to a remote database: the default 5s is not enough.
      { timeout: 120_000, maxWait: 15_000 },
    );
  }
}
