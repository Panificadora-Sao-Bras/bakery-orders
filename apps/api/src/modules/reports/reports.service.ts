import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  ClientStatement,
  CustomerReportFilters,
  Dashboard,
  ReceivablesFilters,
  Receivables,
  ReportFilters,
} from '@orders/shared';
import { daysBetween, fromDate, toDate } from '../../common/dates';
import { clientStatement, customerReportWorkbook, loadCustomerReport } from './customer-report';
import { PrismaService } from '../../prisma/prisma.service';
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

  /**
   * invoiced = REGULAR orders of the period; received = payments of the period (paidOn);
   * receivable = open balance TODAY. Canceled orders and voided payments are out.
   * Volume is small: aggregates in memory over minimal columns (Int sums, no BigInt risk).
   */
  async dashboard(input: ReportFilters): Promise<Dashboard> {
    const f = input.all ? await this.allTime(input) : input;
    const [orders, payments, open, activeCustomers] = await Promise.all([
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
      this.prisma.customer.findMany({
        where: { active: true, ...(f.customerIds.length ? { id: { in: f.customerIds } } : {}) },
        select: { id: true },
      }),
    ]);

    let invoiced = 0;
    let received = 0;
    // More than ~3 months: one bar per month instead of one per day.
    const days = daysBetween(f.from, f.to);
    const granularity = days.length > 92 ? 'month' : 'day';
    const bucket = (iso: string) => (granularity === 'month' ? `${iso.slice(0, 7)}-01` : iso);
    const byDay = new Map(days.map((d) => [bucket(d), { invoiced: 0, received: 0 }]));
    const byMethod = new Map<string, { total: number; count: number }>();
    const byCustomer = new Map<string, { name: string; invoiced: number }>();

    for (const o of orders) {
      invoiced += o.totalCents;
      const day = byDay.get(bucket(fromDate(o.deliveryDate)));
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
      const day = byDay.get(bucket(fromDate(p.paidOn)));
      if (day) day.received += p.amountCents;
    }

    const balanceByCustomer = new Map<string, number>();
    let receivable = 0;
    for (const o of open) {
      receivable += o.remainingCents;
      balanceByCustomer.set(
        o.customerId,
        (balanceByCustomer.get(o.customerId) ?? 0) + o.remainingCents,
      );
    }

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
        .sort((a, b) => b.invoicedCents - a.invoicedCents),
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
