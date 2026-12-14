import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AGING_BANDS, lineCents } from '@orders/shared';
import type {
  ClientStatement,
  CustomerReportFilters,
  Dashboard,
  Metrics,
  ReceivableAging,
  ReceivablesFilters,
  Receivables,
  ReportFilters,
} from '@orders/shared';
import { daysBetween, fromDate, toDate, todayMaceio } from '../../common/dates';
import { clientStatement, customerReportWorkbook, loadCustomerReport } from './customer-report';
import { PrismaService } from '../../prisma/prisma.service';
import { loadMetrics } from './metrics';
import { loadOpenOrders, toOpenOrder } from '../payments/open-orders';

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

  /** "Tudo": the period starts on the first order or payment of the chosen customers. */
  private async allTime(f: ReportFilters): Promise<ReportFilters> {
    const customer = f.customerIds.length ? { customerId: { in: f.customerIds } } : {};
    const [firstOrder, firstPayment] = await Promise.all([
      this.prisma.order.findFirst({
        where: { ...customer, deliveryStatus: { not: 'CANCELED' }, type: 'REGULAR' },
        orderBy: { deliveryDate: 'asc' },
        select: { deliveryDate: true },
      }),
      this.prisma.payment.findFirst({
        where: { ...customer, voidedAt: null },
        orderBy: { paidOn: 'asc' },
        select: { paidOn: true },
      }),
    ]);
    const first = [
      firstOrder && fromDate(firstOrder.deliveryDate),
      firstPayment && fromDate(firstPayment.paidOn),
    ]
      .filter((d): d is string => !!d)
      .sort()[0];
    return { ...f, from: first && first <= f.to ? first : f.to };
  }

  /** Customers with open balance TODAY (not period-based): remaining = total - paid. */
  async receivables(f: ReceivablesFilters): Promise<Receivables> {
    const open = await loadOpenOrders(this.prisma, f.customerIds);
    const byCustomer = new Map<string, Receivables['customers'][number]>();
    for (const o of open) {
      const entry = byCustomer.get(o.customerId) ?? {
        customerId: o.customerId,
        name: o.customerName,
        phone: o.customerPhone,
        receivableCents: 0,
        orders: [],
      };
      entry.receivableCents += o.remainingCents;
      entry.orders.push(toOpenOrder(o));
      byCustomer.set(o.customerId, entry);
    }

    const customers = [...byCustomer.values()].sort(
      (a, b) => b.receivableCents - a.receivableCents,
    );
    return {
      customers,
      totals: {
        receivableCents: customers.reduce((s, c) => s + c.receivableCents, 0),
        customerCount: customers.length,
      },
    };
  }

  /** Numbers of the "Métricas" tab: comparison with the previous period, rhythm, cash health. */
  async metrics(input: ReportFilters): Promise<Metrics> {
    const f = input.all ? await this.allTime(input) : input;
    return loadMetrics(this.prisma, f, input.all);
  }

  /** Open balance TODAY by age of the open orders (days since delivery; opening balance too). */
  async receivableAging(f: ReceivablesFilters): Promise<ReceivableAging> {
    const open = await loadOpenOrders(this.prisma, f.customerIds);
    const today = toDate(todayMaceio()).getTime();
    const bands = AGING_BANDS.map((b) => ({
      key: b.key,
      label: b.label,
      receivableCents: 0,
      orderCount: 0,
      customers: new Set<string>(),
    }));
    let oldestDays: number | null = null;
    for (const o of open) {
      const days = Math.max(0, Math.round((today - toDate(o.deliveryDate).getTime()) / 86400000));
      const i = AGING_BANDS.findIndex(
        (b) => days >= b.minDays && (b.maxDays === null || days <= b.maxDays),
      );
      bands[i].receivableCents += o.remainingCents;
      bands[i].orderCount += 1;
      bands[i].customers.add(o.customerId);
      if (oldestDays === null || days > oldestDays) oldestDays = days;
    }
    return {
      bands: bands.map(({ customers, ...b }) => ({ ...b, customerCount: customers.size })),
      totalCents: bands.reduce((sum, b) => sum + b.receivableCents, 0),
      oldestDays,
    };
  }

  /**
   * invoiced = REGULAR orders of the period; received = payments of the period (paidOn);
   * receivable = open balance TODAY. Canceled orders and voided payments are out.
   * Volume is small: aggregates in memory over minimal columns (Int sums, no BigInt risk).
   */
  async dashboard(input: ReportFilters): Promise<Dashboard> {
    const f = input.all ? await this.allTime(input) : input;
    const [
      orders,
      items,
      products,
      payments,
      open,
      activeCustomers,
      lastOrderRows,
      lastPaymentRows,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: { ...this.where(f), deliveryStatus: { not: 'CANCELED' }, type: 'REGULAR' },
        select: {
          customerId: true,
          deliveryDate: true,
          totalCents: true,
          customer: { select: { name: true } },
        },
      }),
      this.prisma.orderItem.findMany({
        where: {
          order: { ...this.where(f), deliveryStatus: { not: 'CANCELED' }, type: 'REGULAR' },
        },
        select: { productId: true, quantity: true, unitPriceCents: true },
      }),
      this.prisma.product.findMany({
        select: { id: true, name: true, active: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.payment.findMany({
        where: { ...this.paymentsWhere(f), voidedAt: null },
        select: { paidOn: true, amountCents: true },
      }),
      loadOpenOrders(this.prisma, f.customerIds),
      this.prisma.customer.findMany({
        where: { active: true, ...(f.customerIds.length ? { id: { in: f.customerIds } } : {}) },
        select: { id: true },
      }),
      // Last-ever (not period-scoped) order/payment dates, for "dias sem pagamento" and
      // "último pedido" in the "Maiores clientes" table.
      this.prisma.order.groupBy({
        by: ['customerId'],
        where: {
          deliveryStatus: { not: 'CANCELED' },
          type: 'REGULAR',
          ...(f.customerIds.length ? { customerId: { in: f.customerIds } } : {}),
        },
        _max: { deliveryDate: true },
      }),
      this.prisma.payment.groupBy({
        by: ['customerId'],
        where: {
          voidedAt: null,
          ...(f.customerIds.length ? { customerId: { in: f.customerIds } } : {}),
        },
        _max: { paidOn: true },
      }),
    ]);

    let invoiced = 0;
    let received = 0;
    // More than ~3 months: one bar per month instead of one per day.
    const days = daysBetween(f.from, f.to);
    const granularity = days.length > 92 ? 'month' : 'day';
    const bucket = (iso: string) => (granularity === 'month' ? `${iso.slice(0, 7)}-01` : iso);
    const byDay = new Map(days.map((d) => [bucket(d), { invoiced: 0, received: 0 }]));
    const byProductId = new Map<string, { quantity: number; total: number }>();
    const byCustomer = new Map<string, { name: string; invoiced: number }>();

    for (const o of orders) {
      invoiced += o.totalCents;
      const day = byDay.get(bucket(fromDate(o.deliveryDate)));
      if (day) day.invoiced += o.totalCents;

      const cust = byCustomer.get(o.customerId) ?? { name: o.customer.name, invoiced: 0 };
      cust.invoiced += o.totalCents;
      byCustomer.set(o.customerId, cust);
    }
    for (const i of items) {
      const sold = byProductId.get(i.productId) ?? { quantity: 0, total: 0 };
      sold.quantity += i.quantity;
      sold.total += lineCents(i.quantity, i.unitPriceCents);
      byProductId.set(i.productId, sold);
    }
    for (const p of payments) {
      received += p.amountCents;
      const day = byDay.get(bucket(fromDate(p.paidOn)));
      if (day) day.received += p.amountCents;
    }

    const balanceByCustomer = new Map<string, number>();
    const nameByCustomer = new Map<string, string>();
    let receivable = 0;
    for (const o of open) {
      receivable += o.remainingCents;
      balanceByCustomer.set(
        o.customerId,
        (balanceByCustomer.get(o.customerId) ?? 0) + o.remainingCents,
      );
      nameByCustomer.set(o.customerId, o.customerName);
    }
    for (const [customerId, v] of byCustomer) nameByCustomer.set(customerId, v.name);

    const lastOrderByCustomer = new Map(
      lastOrderRows.map((r) => [
        r.customerId,
        r._max.deliveryDate && fromDate(r._max.deliveryDate),
      ]),
    );
    const lastPaymentByCustomer = new Map(
      lastPaymentRows.map((r) => [r.customerId, r._max.paidOn && fromDate(r._max.paidOn)]),
    );

    return {
      period: { from: f.from, to: f.to },
      granularity,
      totals: {
        invoicedCents: invoiced,
        receivedCents: received,
        receivableCents: receivable,
        debtorCount: [...balanceByCustomer.values()].filter((v) => v > 0).length,
        // Active customers with nothing open today (includes those with no orders yet).
        upToDateCount: activeCustomers.filter((c) => (balanceByCustomer.get(c.id) ?? 0) <= 0)
          .length,
        orderCount: orders.length,
      },
      byDay: [...byDay].map(([date, v]) => ({
        date,
        invoicedCents: v.invoiced,
        receivedCents: v.received,
      })),
      // All registered products (inactive ones only if they sold something), best sellers first.
      byProduct: products
        .filter((p) => p.active || byProductId.has(p.id))
        .map((p) => ({
          productId: p.id,
          name: p.name,
          active: p.active,
          quantity: byProductId.get(p.id)?.quantity ?? 0,
          totalCents: byProductId.get(p.id)?.total ?? 0,
        }))
        .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name, 'pt-BR')),
      // Customers who ordered in the period OR still owe something today (a debtor can go
      // quiet for months — they must not disappear from the list just for not ordering now).
      topCustomers: [...new Set([...byCustomer.keys(), ...balanceByCustomer.keys()])]
        .map((customerId) => ({
          customerId,
          name: nameByCustomer.get(customerId) ?? '',
          receivableCents: balanceByCustomer.get(customerId) ?? 0,
          lastOrderDate: lastOrderByCustomer.get(customerId) ?? null,
          lastPaymentDate: lastPaymentByCustomer.get(customerId) ?? null,
        }))
        .sort((a, b) => b.receivableCents - a.receivableCents),
    };
  }

  async customerReport(f: CustomerReportFilters) {
    const report = await loadCustomerReport(this.prisma, f);
    if (!report) throw new NotFoundException('Cliente não encontrado');
    return report;
  }

  async exportCustomer(f: CustomerReportFilters): Promise<{ filename: string; buffer: Buffer }> {
    const report = await this.customerReport(f);
    const slug = report.customerName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .toLowerCase();
    return {
      filename: `${slug || 'cliente'}_${f.from}_${f.to}.xlsx`,
      buffer: await customerReportWorkbook(report),
    };
  }

  async clientStatement(f: CustomerReportFilters): Promise<ClientStatement> {
    return clientStatement(await this.customerReport(f));
  }
}
