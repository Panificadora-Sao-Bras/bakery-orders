import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import type { Dashboard, ReceivablesFilters, Receivables, ReportFilters } from '@orders/shared';
import { daysBetween, fromDate, toDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { loadOpenOrders, toOpenOrder } from '../payments/open-orders';

// Spreadsheet labels (user-facing strings, kept in Portuguese).
const PAYMENT_METHOD_LABEL: Record<string, string> = {
  CASH: 'Dinheiro',
  PIX: 'PIX',
  CARD: 'Cartão',
  ON_CREDIT: 'A prazo',
};
const DELIVERY_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pendente',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelado',
};
const PAYMENT_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Pendente',
  PARTIAL: 'Parcial',
  PAID: 'Pago',
};
const ORDER_TYPE_LABEL: Record<string, string> = {
  REGULAR: 'Pedido',
  OPENING_BALANCE: 'Saldo anterior',
};
const formatDateTimeMaceio = (d: Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Maceio',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(d);
const BRL = '"R$" #,##0.00';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  private where(f: ReportFilters): Prisma.OrderWhereInput {
    return {
      deliveryDate: { gte: toDate(f.from), lte: toDate(f.to) },
      ...(f.customerIds.length ? { customerId: { in: f.customerIds } } : {}),
    };
  }

  /** Non-voided payments received in the period (by paidOn) for the chosen customers. */
  private paymentsWhere(f: ReportFilters): Prisma.PaymentWhereInput {
    return {
      paidOn: { gte: toDate(f.from), lte: toDate(f.to) },
      ...(f.customerIds.length ? { customerId: { in: f.customerIds } } : {}),
    };
  }

  /** Customers with open balance TODAY (not period-based): remaining = total - paid. */
  async receivables(f: ReceivablesFilters): Promise<Receivables> {
    const open = await loadOpenOrders(this.prisma, f.customerIds);
    const byCustomer = new Map<string, Receivables['customers'][number]>();
    for (const o of open) {
      if (f.overdueOnly && !o.overdue) continue;
      const entry = byCustomer.get(o.customerId) ?? {
        customerId: o.customerId,
        name: o.customerName,
        phone: o.customerPhone,
        receivableCents: 0,
        overdueCents: 0,
        orders: [],
      };
      entry.receivableCents += o.remainingCents;
      if (o.overdue) entry.overdueCents += o.remainingCents;
      entry.orders.push(toOpenOrder(o));
      byCustomer.set(o.customerId, entry);
    }

    const customers = [...byCustomer.values()].sort(
      (a, b) => b.overdueCents - a.overdueCents || b.receivableCents - a.receivableCents,
    );
    return {
      customers,
      totals: {
        receivableCents: customers.reduce((s, c) => s + c.receivableCents, 0),
        overdueCents: customers.reduce((s, c) => s + c.overdueCents, 0),
        customerCount: customers.length,
      },
    };
  }

  /**
   * invoiced = REGULAR orders of the period; received = payments of the period (paidOn);
   * receivable/overdue = open balance TODAY. Canceled orders and voided payments are out.
   * Volume is small: aggregates in memory over minimal columns (Int sums, no BigInt risk).
   */
  async dashboard(f: ReportFilters): Promise<Dashboard> {
    const [orders, payments, open] = await Promise.all([
      this.prisma.order.findMany({
        where: { ...this.where(f), deliveryStatus: { not: 'CANCELED' }, type: 'REGULAR' },
        select: {
          customerId: true,
          deliveryDate: true,
          paymentMethod: true,
          totalCents: true,
          customer: { select: { name: true } },
        },
      }),
      this.prisma.payment.findMany({
        where: { ...this.paymentsWhere(f), voidedAt: null },
        select: { paidOn: true, amountCents: true },
      }),
      loadOpenOrders(this.prisma, f.customerIds),
    ]);

    let invoiced = 0;
    let received = 0;
    const byDay = new Map(daysBetween(f.from, f.to).map((d) => [d, { invoiced: 0, received: 0 }]));
    const byMethod = new Map<string, { total: number; count: number }>();
    const byCustomer = new Map<string, { name: string; invoiced: number }>();

    for (const o of orders) {
      invoiced += o.totalCents;
      const day = byDay.get(fromDate(o.deliveryDate));
      if (day) day.invoiced += o.totalCents;

      const method = byMethod.get(o.paymentMethod) ?? { total: 0, count: 0 };
      method.total += o.totalCents;
      method.count += 1;
      byMethod.set(o.paymentMethod, method);

      const cust = byCustomer.get(o.customerId) ?? { name: o.customer.name, invoiced: 0 };
      cust.invoiced += o.totalCents;
      byCustomer.set(o.customerId, cust);
    }
    for (const p of payments) {
      received += p.amountCents;
      const day = byDay.get(fromDate(p.paidOn));
      if (day) day.received += p.amountCents;
    }

    const balanceByCustomer = new Map<string, number>();
    let receivable = 0;
    let overdue = 0;
    for (const o of open) {
      receivable += o.remainingCents;
      if (o.overdue) overdue += o.remainingCents;
      balanceByCustomer.set(
        o.customerId,
        (balanceByCustomer.get(o.customerId) ?? 0) + o.remainingCents,
      );
    }

    return {
      period: { from: f.from, to: f.to },
      totals: {
        invoicedCents: invoiced,
        receivedCents: received,
        receivableCents: receivable,
        overdueCents: overdue,
        orderCount: orders.length,
      },
      byDay: [...byDay].map(([date, v]) => ({
        date,
        invoicedCents: v.invoiced,
        receivedCents: v.received,
      })),
      byPaymentMethod: [...byMethod]
        .map(([method, v]) => ({
          method: method as Dashboard['byPaymentMethod'][number]['method'],
          totalCents: v.total,
          count: v.count,
        }))
        .sort((a, b) => b.totalCents - a.totalCents),
      topCustomers: [...byCustomer]
        .map(([customerId, v]) => ({
          customerId,
          name: v.name,
          invoicedCents: v.invoiced,
          receivableCents: balanceByCustomer.get(customerId) ?? 0,
        }))
        .sort((a, b) => b.invoicedCents - a.invoicedCents)
        .slice(0, 10),
    };
  }

  async export(f: ReportFilters): Promise<{ filename: string; buffer: Buffer }> {
    const [orders, payments, open] = await Promise.all([
      this.prisma.order.findMany({
        where: this.where(f),
        orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'asc' }],
        include: {
          customer: { select: { name: true, document: true } },
          items: { include: { product: { select: { name: true } } } },
        },
      }),
      this.prisma.payment.findMany({
        where: this.paymentsWhere(f),
        orderBy: [{ paidOn: 'asc' }, { createdAt: 'asc' }],
        include: {
          customer: { select: { name: true } },
          createdBy: { select: { name: true } },
        },
      }),
      loadOpenOrders(this.prisma, f.customerIds),
    ]);

    const wb = new ExcelJS.Workbook();
    const toReais = (cents: number) => cents / 100; // only in the export
    const styleHeader = (ws: ExcelJS.Worksheet) => {
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    };

    const wsOrders = wb.addWorksheet('Pedidos');
    wsOrders.columns = [
      { header: 'Pedido', key: 'id', width: 10 },
      { header: 'Tipo', key: 'type', width: 16 },
      { header: 'Data de entrega', key: 'date', width: 16 },
      { header: 'Cliente', key: 'customer', width: 30 },
      { header: 'Documento', key: 'document', width: 18 },
      { header: 'Forma de pagamento', key: 'method', width: 20 },
      { header: 'Vencimento', key: 'due', width: 14 },
      { header: 'Status da entrega', key: 'delivery', width: 18 },
      { header: 'Status do pagamento', key: 'payment', width: 20 },
      { header: 'Pago em', key: 'paidAt', width: 18 },
      { header: 'Total', key: 'total', width: 14, style: { numFmt: BRL } },
      { header: 'Pago', key: 'paid', width: 14, style: { numFmt: BRL } },
      { header: 'Saldo', key: 'balance', width: 14, style: { numFmt: BRL } },
    ];
    styleHeader(wsOrders);

    const wsItems = wb.addWorksheet('Itens');
    wsItems.columns = [
      { header: 'Pedido', key: 'id', width: 10 },
      { header: 'Data de entrega', key: 'date', width: 16 },
      { header: 'Cliente', key: 'customer', width: 30 },
      { header: 'Produto', key: 'product', width: 28 },
      { header: 'Quantidade', key: 'quantity', width: 12 },
      { header: 'Preço unitário', key: 'price', width: 16, style: { numFmt: BRL } },
      { header: 'Subtotal', key: 'subtotal', width: 14, style: { numFmt: BRL } },
    ];
    styleHeader(wsItems);

    const wsPayments = wb.addWorksheet('Pagamentos');
    wsPayments.columns = [
      { header: 'Data', key: 'date', width: 14 },
      { header: 'Cliente', key: 'customer', width: 30 },
      { header: 'Forma', key: 'method', width: 14 },
      { header: 'Valor', key: 'amount', width: 14, style: { numFmt: BRL } },
      { header: 'Observação', key: 'notes', width: 36 },
      { header: 'Registrado por', key: 'by', width: 22 },
      { header: 'Estornado', key: 'voided', width: 12 },
    ];
    styleHeader(wsPayments);

    // customer name -> numbers for the summary
    const byCustomer = new Map<string, { invoiced: number; received: number; balance: number }>();
    const entry = (name: string) => {
      const c = byCustomer.get(name) ?? { invoiced: 0, received: 0, balance: 0 };
      byCustomer.set(name, c);
      return c;
    };
    let invoiced = 0;
    let received = 0;

    for (const o of orders) {
      const code = o.id.slice(0, 8);
      wsOrders.addRow({
        id: code,
        type: ORDER_TYPE_LABEL[o.type],
        date: fromDate(o.deliveryDate),
        customer: o.customer.name,
        document: o.customer.document ?? '',
        method: PAYMENT_METHOD_LABEL[o.paymentMethod],
        due: o.dueDate ? fromDate(o.dueDate) : '',
        delivery: DELIVERY_STATUS_LABEL[o.deliveryStatus],
        payment: PAYMENT_STATUS_LABEL[o.paymentStatus],
        paidAt: o.paidAt ? formatDateTimeMaceio(o.paidAt) : '',
        total: toReais(o.totalCents),
        paid: toReais(o.paidCents),
        balance: toReais(o.totalCents - o.paidCents),
      });
      for (const i of o.items) {
        wsItems.addRow({
          id: code,
          date: fromDate(o.deliveryDate),
          customer: o.customer.name,
          product: i.product.name,
          quantity: i.quantity,
          price: toReais(i.unitPriceCents),
          subtotal: toReais(i.quantity * i.unitPriceCents),
        });
      }
      if (o.deliveryStatus !== 'CANCELED' && o.type === 'REGULAR') {
        invoiced += o.totalCents;
        entry(o.customer.name).invoiced += o.totalCents;
      }
    }

    for (const p of payments) {
      wsPayments.addRow({
        date: fromDate(p.paidOn),
        customer: p.customer.name,
        method: PAYMENT_METHOD_LABEL[p.method],
        amount: toReais(p.amountCents),
        notes: p.notes ?? '',
        by: p.createdBy.name,
        voided: p.voidedAt ? 'Sim' : 'Não',
      });
      if (!p.voidedAt) {
        received += p.amountCents;
        entry(p.customer.name).received += p.amountCents;
      }
    }

    let balance = 0;
    for (const o of open) {
      balance += o.remainingCents;
      entry(o.customerName).balance += o.remainingCents;
    }

    const wsSummary = wb.addWorksheet('Resumo');
    wsSummary.columns = [
      { header: 'Item', key: 'k', width: 32 },
      { header: 'Faturado no período', key: 'f', width: 20, style: { numFmt: BRL } },
      { header: 'Recebido no período', key: 'r', width: 20, style: { numFmt: BRL } },
      { header: 'Saldo em aberto hoje', key: 'a', width: 20, style: { numFmt: BRL } },
    ];
    styleHeader(wsSummary);
    wsSummary.addRow({
      k: `Total (${f.from} a ${f.to})`,
      f: toReais(invoiced),
      r: toReais(received),
      a: toReais(balance),
    }).font = { bold: true };
    wsSummary.addRow({});
    for (const [name, v] of [...byCustomer].sort((a, b) => b[1].invoiced - a[1].invoiced)) {
      wsSummary.addRow({
        k: name,
        f: toReais(v.invoiced),
        r: toReais(v.received),
        a: toReais(v.balance),
      });
    }
    wsSummary.addRow({});
    for (const note of [
      'Faturado: pedidos do período, sem saldo anterior. Recebido: pagamentos do período.',
      'Saldo em aberto: o que o cliente deve hoje (inclui saldo anterior). Cancelados e pagamentos estornados ficam fora dos totais.',
    ]) {
      wsSummary.addRow({ k: note }).font = { italic: true };
    }

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    return { filename: `orders_${f.from}_${f.to}.xlsx`, buffer };
  }
}
