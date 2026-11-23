import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import type { Dashboard, ReceivablesFilters, Receivables, ReportFilters } from '@orders/shared';
import { daysBetween, fromDate, toDate, todayMaceio } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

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
const PAYMENT_STATUS_LABEL: Record<string, string> = { PENDING: 'Pendente', PAID: 'Pago' };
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

  async receivables(f: ReceivablesFilters): Promise<Receivables> {
    const orders = await this.prisma.order.findMany({
      where: { ...this.where(f), deliveryStatus: { not: 'CANCELED' }, paymentStatus: 'PENDING' },
      orderBy: [{ dueDate: 'asc' }, { deliveryDate: 'asc' }],
      select: {
        id: true,
        deliveryDate: true,
        dueDate: true,
        paymentMethod: true,
        totalCents: true,
        customer: { select: { id: true, name: true, phone: true } },
      },
    });

    const today = todayMaceio();
    const byCustomer = new Map<string, Receivables['customers'][number]>();
    for (const o of orders) {
      const due = o.dueDate ? fromDate(o.dueDate) : null;
      const overdue = o.paymentMethod === 'ON_CREDIT' && due !== null && due < today;
      if (f.overdueOnly && !overdue) continue;

      const entry = byCustomer.get(o.customer.id) ?? {
        customerId: o.customer.id,
        name: o.customer.name,
        phone: o.customer.phone,
        receivableCents: 0,
        overdueCents: 0,
        orders: [],
      };
      entry.receivableCents += o.totalCents;
      if (overdue) entry.overdueCents += o.totalCents;
      entry.orders.push({
        id: o.id,
        deliveryDate: fromDate(o.deliveryDate),
        dueDate: due,
        paymentMethod: o.paymentMethod,
        totalCents: o.totalCents,
        overdue,
      });
      byCustomer.set(o.customer.id, entry);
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

  async dashboard(f: ReportFilters): Promise<Dashboard> {
    // Canceled orders are excluded from everything. Volume is small: aggregates in
    // memory over minimal columns (Int sums in JS, no BigInt risk).
    const orders = await this.prisma.order.findMany({
      where: { ...this.where(f), deliveryStatus: { not: 'CANCELED' } },
      select: {
        customerId: true,
        deliveryDate: true,
        dueDate: true,
        paymentMethod: true,
        paymentStatus: true,
        totalCents: true,
        customer: { select: { name: true } },
      },
    });

    const today = todayMaceio();
    let invoiced = 0;
    let received = 0;
    let overdue = 0;
    const byDay = new Map(daysBetween(f.from, f.to).map((d) => [d, { invoiced: 0, received: 0 }]));
    const byMethod = new Map<string, { total: number; count: number }>();
    const byCustomer = new Map<string, { name: string; invoiced: number; receivable: number }>();

    for (const o of orders) {
      const paid = o.paymentStatus === 'PAID';
      invoiced += o.totalCents;
      if (paid) received += o.totalCents;
      if (!paid && o.paymentMethod === 'ON_CREDIT' && o.dueDate && fromDate(o.dueDate) < today) {
        overdue += o.totalCents;
      }

      const day = byDay.get(fromDate(o.deliveryDate));
      if (day) {
        day.invoiced += o.totalCents;
        if (paid) day.received += o.totalCents;
      }

      const method = byMethod.get(o.paymentMethod) ?? { total: 0, count: 0 };
      method.total += o.totalCents;
      method.count += 1;
      byMethod.set(o.paymentMethod, method);

      const cust = byCustomer.get(o.customerId) ?? {
        name: o.customer.name,
        invoiced: 0,
        receivable: 0,
      };
      cust.invoiced += o.totalCents;
      if (!paid) cust.receivable += o.totalCents;
      byCustomer.set(o.customerId, cust);
    }

    return {
      period: { from: f.from, to: f.to },
      totals: {
        invoicedCents: invoiced,
        receivedCents: received,
        receivableCents: invoiced - received,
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
          receivableCents: v.receivable,
        }))
        .sort((a, b) => b.invoicedCents - a.invoicedCents)
        .slice(0, 10),
    };
  }

  async export(f: ReportFilters): Promise<{ filename: string; buffer: Buffer }> {
    const orders = await this.prisma.order.findMany({
      where: this.where(f),
      orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'asc' }],
      include: {
        customer: { select: { name: true, document: true } },
        items: { include: { product: { select: { name: true } } } },
      },
    });

    const wb = new ExcelJS.Workbook();
    const toReais = (cents: number) => cents / 100; // only in the export
    const styleHeader = (ws: ExcelJS.Worksheet) => {
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    };

    const wsOrders = wb.addWorksheet('Pedidos');
    wsOrders.columns = [
      { header: 'Pedido', key: 'id', width: 10 },
      { header: 'Data de entrega', key: 'date', width: 16 },
      { header: 'Cliente', key: 'customer', width: 30 },
      { header: 'Documento', key: 'document', width: 18 },
      { header: 'Forma de pagamento', key: 'method', width: 20 },
      { header: 'Vencimento', key: 'due', width: 14 },
      { header: 'Status da entrega', key: 'delivery', width: 18 },
      { header: 'Status do pagamento', key: 'payment', width: 20 },
      { header: 'Pago em', key: 'paidAt', width: 18 },
      { header: 'Total', key: 'total', width: 14, style: { numFmt: BRL } },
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

    let invoiced = 0;
    let received = 0;
    const byCustomer = new Map<string, { invoiced: number; received: number }>();

    for (const o of orders) {
      const code = o.id.slice(0, 8);
      wsOrders.addRow({
        id: code,
        date: fromDate(o.deliveryDate),
        customer: o.customer.name,
        document: o.customer.document ?? '',
        method: PAYMENT_METHOD_LABEL[o.paymentMethod],
        due: o.dueDate ? fromDate(o.dueDate) : '',
        delivery: DELIVERY_STATUS_LABEL[o.deliveryStatus],
        payment: PAYMENT_STATUS_LABEL[o.paymentStatus],
        paidAt: o.paidAt ? formatDateTimeMaceio(o.paidAt) : '',
        total: toReais(o.totalCents),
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
      if (o.deliveryStatus !== 'CANCELED') {
        const paid = o.paymentStatus === 'PAID';
        invoiced += o.totalCents;
        if (paid) received += o.totalCents;
        const c = byCustomer.get(o.customer.name) ?? { invoiced: 0, received: 0 };
        c.invoiced += o.totalCents;
        if (paid) c.received += o.totalCents;
        byCustomer.set(o.customer.name, c);
      }
    }

    const wsSummary = wb.addWorksheet('Resumo');
    wsSummary.columns = [
      { header: 'Item', key: 'k', width: 32 },
      { header: 'Faturado', key: 'f', width: 16, style: { numFmt: BRL } },
      { header: 'Recebido', key: 'r', width: 16, style: { numFmt: BRL } },
      { header: 'A receber', key: 'a', width: 16, style: { numFmt: BRL } },
    ];
    styleHeader(wsSummary);
    wsSummary.addRow({
      k: `Total (${f.from} a ${f.to})`,
      f: toReais(invoiced),
      r: toReais(received),
      a: toReais(invoiced - received),
    }).font = { bold: true };
    wsSummary.addRow({});
    for (const [name, v] of [...byCustomer].sort((a, b) => b[1].invoiced - a[1].invoiced)) {
      wsSummary.addRow({
        k: name,
        f: toReais(v.invoiced),
        r: toReais(v.received),
        a: toReais(v.invoiced - v.received),
      });
    }
    wsSummary.addRow({});
    wsSummary.addRow({ k: 'Pedidos cancelados não entram nos totais.' }).font = { italic: true };

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    return { filename: `orders_${f.from}_${f.to}.xlsx`, buffer };
  }
}
