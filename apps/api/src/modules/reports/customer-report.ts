import ExcelJS from 'exceljs';
import type { CustomerReportFilters } from '@orders/shared';
import { fromDate, toDate } from '../../common/dates';
import type { PrismaService } from '../../prisma/prisma.service';

const MONTHS = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];
const METHOD_LABEL: Record<string, string> = {
  CASH: 'Dinheiro',
  PIX: 'Pix',
  CARD: 'Cartão',
  ON_CREDIT: 'A prazo',
};
const UNIT_LABEL: Record<string, [string, string]> = {
  PCT: ['bolsa', 'bolsas'],
  UN: ['unidade', 'unidades'],
  DZ: ['dúzia', 'dúzias'],
};

/** '2026-04-21' -> '21/abr./26' (spreadsheet standard). */
export const sheetDate = (iso: string) =>
  `${iso.slice(8, 10)}/${MONTHS[Number(iso.slice(5, 7)) - 1]}/${iso.slice(2, 4)}`;
const dateBR = (iso: string) => iso.split('-').reverse().join('/');

interface ReportProduct {
  id: string;
  name: string;
  unit: string;
}
export interface CustomerReport {
  customerName: string;
  from: string;
  to: string;
  products: ReportProduct[]; // only those bought in the period, by name
  orders: {
    date: string;
    totalCents: number;
    quantities: Map<string, number>;
    note: string;
  }[];
  payments: { date: string; amountCents: number; note: string }[];
  ordersCents: number;
  previousCents: number;
  paidCents: number;
  totalCents: number;
  quantityByProduct: Map<string, number>;
}

export async function loadCustomerReport(
  prisma: PrismaService,
  f: CustomerReportFilters,
): Promise<CustomerReport | null> {
  const customer = await prisma.customer.findUnique({ where: { id: f.customerId } });
  if (!customer) return null;
  const from = toDate(f.from);
  const to = toDate(f.to);
  const notCanceled = { customerId: f.customerId, deliveryStatus: { not: 'CANCELED' as const } };

  const [orders, payments, previousOrders, previousPayments] = await Promise.all([
    prisma.order.findMany({
      where: { ...notCanceled, deliveryDate: { gte: from, lte: to } },
      orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'asc' }],
      include: {
        items: { include: { product: { select: { id: true, name: true, unit: true } } } },
      },
    }),
    prisma.payment.findMany({
      where: { customerId: f.customerId, voidedAt: null, paidOn: { gte: from, lte: to } },
      orderBy: [{ paidOn: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.order.aggregate({
      where: { ...notCanceled, deliveryDate: { lt: from } },
      _sum: { totalCents: true },
    }),
    prisma.payment.aggregate({
      where: { customerId: f.customerId, voidedAt: null, paidOn: { lt: from } },
      _sum: { amountCents: true },
    }),
  ]);

  const productMap = new Map<string, ReportProduct>();
  const quantityByProduct = new Map<string, number>();
  const rows = orders.map((o) => {
    const quantities = new Map<string, number>();
    for (const i of o.items) {
      productMap.set(i.product.id, i.product);
      quantities.set(i.product.id, (quantities.get(i.product.id) ?? 0) + i.quantity);
      quantityByProduct.set(i.product.id, (quantityByProduct.get(i.product.id) ?? 0) + i.quantity);
    }
    return {
      date: fromDate(o.deliveryDate),
      totalCents: o.totalCents,
      quantities,
      note: [o.type === 'OPENING_BALANCE' ? 'Saldo anterior' : '', o.notes ?? '']
        .filter(Boolean)
        .join(' · '),
    };
  });

  const ordersCents = rows.reduce((s, o) => s + o.totalCents, 0);
  const paidCents = payments.reduce((s, p) => s + p.amountCents, 0);
  const previousCents =
    (previousOrders._sum.totalCents ?? 0) - (previousPayments._sum.amountCents ?? 0);

  return {
    customerName: customer.name,
    from: f.from,
    to: f.to,
    products: [...productMap.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    orders: rows,
    payments: payments.map((p) => ({
      date: fromDate(p.paidOn),
      amountCents: p.amountCents,
      note: [METHOD_LABEL[p.method], p.notes ?? ''].filter(Boolean).join(' · '),
    })),
    ordersCents,
    previousCents,
    paidCents,
    totalCents: previousCents + ordersCents - paidCents,
    quantityByProduct,
  };
}

/** "Você, no período de X até Y, comprou 20 bolsas de pão hambúrguer, ..." */
export function customerReportText(r: CustomerReport): string {
  const period = `no período de ${dateBR(r.from)} até ${dateBR(r.to)}`;
  const parts = r.products.map((p) => {
    const qty = r.quantityByProduct.get(p.id) ?? 0;
    const [one, many] = UNIT_LABEL[p.unit] ?? [p.unit.toLowerCase(), p.unit.toLowerCase()];
    return `${qty} ${qty === 1 ? one : many} de ${p.name.toLowerCase()}`;
  });
  if (parts.length === 0) return `Você, ${period}, não fez nenhuma compra.`;
  const list = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} e ${parts.at(-1)}`;
  return `Você, ${period}, comprou ${list}.`;
}

const FONT = 'Comfortaa';
const BRL = '"R$" #,##0.00;-"R$" #,##0.00';
const RED = 'FFD93025';

/** Spreadsheet in the layout of the admin's manual control sheet (one customer). */
export async function customerReportWorkbook(r: CustomerReport): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(r.customerName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const reais = (c: number) => c / 100;

  const nProducts = r.products.length;
  // Columns: A No | B Data do Pedido | C Produto/Valor | D.. products | obs | (gap) | payments: No, Data, Valor, obs
  const colNo = 1;
  const firstProduct = 4;
  const colObs = firstProduct + nProducts;
  const payNo = colObs + 2;
  const payDate = payNo + 1;
  const payValue = payNo + 2;
  const payObs = payNo + 3;

  const widths = new Map<number, number>([
    [colNo, 6],
    [2, 17],
    [3, 16],
    [colObs, 28],
    [colObs + 1, 4],
    [payNo, 6],
    [payDate, 17],
    [payValue, 16],
    [payObs, 28],
  ]);
  for (let i = 0; i < nProducts; i++) widths.set(firstProduct + i, 14);
  for (const [c, w] of widths) ws.getColumn(c).width = w;

  const set = (
    row: number,
    col: number,
    value: ExcelJS.CellValue,
    opts: {
      size?: number;
      bold?: boolean;
      color?: string;
      fmt?: string;
      align?: 'left' | 'center' | 'right';
    } = {},
  ) => {
    const cell = ws.getCell(row, col);
    cell.value = value;
    cell.font = {
      name: FONT,
      size: opts.size ?? 10,
      bold: opts.bold,
      ...(opts.color ? { color: { argb: opts.color } } : {}),
    };
    if (opts.fmt) cell.numFmt = opts.fmt;
    cell.alignment = { vertical: 'middle', horizontal: opts.align };
    return cell;
  };

  set(1, 1, 'CLIENTE', { size: 10, bold: true });
  set(1, 2, r.customerName, { size: 10 });
  set(1, payNo, `Período: ${sheetDate(r.from)} a ${sheetDate(r.to)}`, { size: 10 });

  ws.mergeCells(2, 1, 2, colObs);
  set(2, 1, 'Descrição', { size: 14, align: 'center' });
  ws.mergeCells(2, payNo, 2, payObs);
  set(2, payNo, 'Pagamentos', { size: 14, align: 'center' });

  set(3, colNo, 'No', { size: 14 });
  set(3, 2, 'Data do Pedido', { size: 14 });
  set(3, 3, 'Produto/Valor', { size: 14 });
  r.products.forEach((p, i) => {
    const c = set(3, firstProduct + i, p.name, { size: 14, align: 'center' });
    c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  });
  set(3, colObs, 'obs', { size: 14 });
  set(3, payNo, 'No', { size: 14 });
  set(3, payDate, 'Data', { size: 14 });
  set(3, payValue, 'Valor', { size: 14 });
  set(3, payObs, 'obs', { size: 14 });
  ws.getRow(3).height = 36;

  const FIRST = 4;
  r.orders.forEach((o, i) => {
    const row = FIRST + i;
    set(row, colNo, i + 1, { align: 'center' });
    set(row, 2, sheetDate(o.date), { align: 'right' });
    set(row, 3, reais(o.totalCents), { fmt: BRL });
    r.products.forEach((p, j) =>
      set(row, firstProduct + j, o.quantities.get(p.id) ?? 0, { align: 'center' }),
    );
    set(row, colObs, o.note);
  });
  const lastOrder = FIRST + r.orders.length - 1;
  const totalRow = lastOrder + 1;
  if (r.orders.length > 0) {
    set(totalRow, 2, 'Total', { bold: true, align: 'right' });
    set(
      totalRow,
      3,
      { formula: `SUM(C${FIRST}:C${lastOrder})`, result: reais(r.ordersCents) },
      { bold: true, fmt: BRL },
    );
    r.products.forEach((p, j) => {
      const col = ws.getColumn(firstProduct + j).letter;
      set(
        totalRow,
        firstProduct + j,
        {
          formula: `SUM(${col}${FIRST}:${col}${lastOrder})`,
          result: r.quantityByProduct.get(p.id) ?? 0,
        },
        { bold: true, align: 'center' },
      );
    });
  }

  r.payments.forEach((p, i) => {
    const row = FIRST + i;
    set(row, payNo, i + 1, { align: 'center' });
    set(row, payDate, sheetDate(p.date), { align: 'right' });
    set(row, payValue, reais(p.amountCents), { fmt: BRL });
    set(row, payObs, p.note);
  });
  const lastPayment = FIRST + Math.max(r.payments.length, 4) - 1;

  // Balance block under the payments
  const b = lastPayment + 2;
  ws.mergeCells(b, payNo, b, payObs);
  set(b, payNo, 'Balanço', { size: 14, align: 'center' });
  const label = (row: number, text: string) => {
    ws.mergeCells(row, payNo, row, payDate);
    set(row, payNo, text, { size: 14 });
  };
  const payRange = `${ws.getColumn(payValue).letter}${FIRST}:${ws.getColumn(payValue).letter}${lastPayment}`;
  const vcol = ws.getColumn(payValue).letter;
  label(b + 1, 'Total Pedidos');
  set(
    b + 1,
    payValue,
    {
      formula: r.orders.length > 0 ? `C${totalRow}` : '0',
      result: reais(r.ordersCents),
    },
    { size: 14, fmt: BRL },
  );
  label(b + 2, 'Total Anterior');
  set(b + 2, payValue, reais(r.previousCents), { size: 14, fmt: BRL });
  label(b + 3, 'Total Pago');
  set(
    b + 3,
    payValue,
    { formula: `-SUM(${payRange})`, result: -reais(r.paidCents) },
    { size: 14, fmt: BRL },
  );
  label(b + 4, 'Total');
  set(
    b + 4,
    payValue,
    { formula: `SUM(${vcol}${b + 1}:${vcol}${b + 3})`, result: reais(r.totalCents) },
    { size: 14, fmt: BRL, color: r.totalCents > 0 ? RED : undefined },
  );

  ws.views = [{ state: 'frozen', ySplit: 3 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
