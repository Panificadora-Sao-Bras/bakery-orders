import { Injectable, NotFoundException } from '@nestjs/common';
import { Customer, Prisma } from '@prisma/client';
import type {
  CreateCustomerInput,
  CustomerInsights,
  CustomerStatement,
  UpdateCustomerInput,
} from '@orders/shared';
import { lineCents, matchesSearch } from '@orders/shared';
import { fromDate, toDate, todayMaceio } from '../../common/dates';
import { loadOpenOrders, toOpenOrder } from '../payments/open-orders';
import { paymentInclude, toPayment } from '../payments/payments.mapper';
import { PrismaService } from '../../prisma/prisma.service';

const toPublic = (c: Customer) => ({
  id: c.id,
  name: c.name,
  phone: c.phone,
  address: c.address,
  notes: c.notes,
  active: c.active,
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
});

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * `status` filters by situation. The text search ignores case and accents and needs every word
   * to appear in the name, phone, address or notes (so "maria centro" works); phones match
   * however they were typed.
   */
  async list(q: string | undefined, status: 'active' | 'inactive' | 'all' = 'active') {
    const where: Prisma.CustomerWhereInput =
      status === 'all' ? {} : { active: status === 'active' };
    const customers = await this.prisma.customer.findMany({ where, orderBy: { name: 'asc' } });
    const term = q?.trim();
    return customers
      .filter((c) => !term || matchesSearch(term, [c.name, c.phone, c.address, c.notes]))
      .map(toPublic);
  }

  async find(id: string, activeOnly: boolean) {
    const c = await this.prisma.customer.findUnique({ where: { id } });
    if (!c || (activeOnly && !c.active)) throw new NotFoundException('Cliente não encontrado');
    return toPublic(c);
  }

  async create(dto: CreateCustomerInput) {
    const c = await this.prisma.customer.create({
      data: {
        name: dto.name,
        phone: dto.phone ?? null,
        address: dto.address ?? null,
        notes: dto.notes ?? null,
      },
    });
    return toPublic(c);
  }

  async update(id: string, dto: UpdateCustomerInput) {
    await this.find(id, false);
    const c = await this.prisma.customer.update({ where: { id }, data: dto });
    return toPublic(c);
  }

  /** Open balance, open orders (oldest first) and the payment history (latest 1000) of a customer. */
  async statement(id: string): Promise<CustomerStatement> {
    const customer = await this.find(id, false);
    const open = await loadOpenOrders(this.prisma, [id]);
    const payments = await this.prisma.payment.findMany({
      where: { customerId: id },
      orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }],
      take: 1000,
      include: paymentInclude,
    });
    return {
      customer,
      balanceCents: open.reduce((s, o) => s + o.remainingCents, 0),
      openOrders: open.map(toOpenOrder),
      payments: payments.map(toPayment),
    };
  }

  async insights(id: string): Promise<CustomerInsights> {
    await this.find(id, false);
    const [orders, payments, items, open] = await Promise.all([
      this.prisma.order.findMany({
        where: { customerId: id, deliveryStatus: { not: 'CANCELED' } },
        select: { deliveryDate: true, totalCents: true, type: true },
      }),
      this.prisma.payment.findMany({
        where: { customerId: id, voidedAt: null },
        select: { paidOn: true, amountCents: true },
        orderBy: { paidOn: 'asc' },
      }),
      this.prisma.orderItem.findMany({
        where: { order: { customerId: id, type: 'REGULAR', deliveryStatus: { not: 'CANCELED' } } },
        select: {
          orderId: true,
          productId: true,
          quantity: true,
          unitPriceCents: true,
          product: { select: { name: true } },
        },
      }),
      loadOpenOrders(this.prisma, [id]),
    ]);

    const today = todayMaceio();
    const dayDiff = (a: string, b: string) =>
      Math.round((toDate(a).getTime() - toDate(b).getTime()) / 86_400_000);
    const plusDays = (iso: string, n: number) =>
      fromDate(new Date(toDate(iso).getTime() + n * 86_400_000));

    const regular = orders
      .filter((o) => o.type === 'REGULAR')
      .map((o) => ({ date: fromDate(o.deliveryDate), cents: o.totalCents }));
    const opening = orders
      .filter((o) => o.type === 'OPENING_BALANCE')
      .map((o) => ({ date: fromDate(o.deliveryDate), cents: o.totalCents }));
    const pays = payments.map((p) => ({ date: fromDate(p.paidOn), cents: p.amountCents }));

    const sum = (rows: { cents: number }[]) => rows.reduce((s, r) => s + r.cents, 0);
    const purchasedCents = sum(regular);
    const dates = [...new Set(regular.map((o) => o.date))].sort();
    const gaps = dates.slice(1).map((d, i) => dayDiff(d, dates[i]));
    const recentGaps = gaps.slice(-10);
    const lastOrderDate = dates.at(-1) ?? null;
    const lastPay = pays.at(-1) ?? null;

    const within = (from: string, to: string) =>
      sum(regular.filter((o) => o.date >= from && o.date <= to));

    // Month by month, with the open balance at the end of each month.
    const allDates = [...regular, ...opening, ...pays].map((r) => r.date).sort();
    const monthly: CustomerInsights['monthly'] = [];
    if (allDates.length > 0) {
      let [y, m] = allDates[0].slice(0, 7).split('-').map(Number);
      const [cy, cm] = today.slice(0, 7).split('-').map(Number);
      while (y < cy || (y === cy && m <= cm)) {
        const month = `${y}-${String(m).padStart(2, '0')}`;
        const inMonth = (r: { date: string }) => r.date.startsWith(month);
        const upTo = (r: { date: string }) => r.date.slice(0, 7) <= month;
        monthly.push({
          month,
          purchasedCents: sum(regular.filter(inMonth)),
          paidCents: sum(pays.filter(inMonth)),
          balanceCents:
            sum(regular.filter(upTo)) + sum(opening.filter(upTo)) - sum(pays.filter(upTo)),
        });
        m++;
        if (m > 12) {
          m = 1;
          y++;
        }
      }
    }

    const byProduct = new Map<
      string,
      { name: string; quantity: number; totalCents: number; orders: Set<string> }
    >();
    for (const it of items) {
      const p = byProduct.get(it.productId) ?? {
        name: it.product.name,
        quantity: 0,
        totalCents: 0,
        orders: new Set<string>(),
      };
      p.quantity += it.quantity;
      p.totalCents += lineCents(it.quantity, it.unitPriceCents);
      p.orders.add(it.orderId);
      byProduct.set(it.productId, p);
    }

    return {
      purchasedCents,
      orderCount: regular.length,
      avgTicketCents: regular.length ? Math.round(purchasedCents / regular.length) : 0,
      paidCents: sum(pays),
      balanceCents: open.reduce((s, o) => s + o.remainingCents, 0),
      openingBalanceCents: sum(opening),
      firstOrderDate: dates[0] ?? null,
      lastOrderDate,
      daysSinceLastOrder: lastOrderDate ? dayDiff(today, lastOrderDate) : null,
      avgDaysBetweenOrders: recentGaps.length
        ? Math.round((recentGaps.reduce((a, b) => a + b, 0) / recentGaps.length) * 10) / 10
        : null,
      lastPayment: lastPay ? { date: lastPay.date, amountCents: lastPay.cents } : null,
      last30Cents: within(plusDays(today, -29), today),
      previous30Cents: within(plusDays(today, -59), plusDays(today, -30)),
      monthly: monthly.slice(-24),
      products: [...byProduct.entries()]
        .map(([productId, p]) => ({
          productId,
          name: p.name,
          quantity: p.quantity,
          totalCents: p.totalCents,
          orderCount: p.orders.size,
        }))
        .sort((a, b) => b.totalCents - a.totalCents),
    };
  }

  /** LGPD: everything the system holds about one customer, to answer an access request. */
  async personalData(id: string) {
    const customer = await this.find(id, false);
    const [orders, payments] = await Promise.all([
      this.prisma.order.findMany({
        where: { customerId: id },
        orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'asc' }],
        include: { items: { include: { product: { select: { name: true, unit: true } } } } },
      }),
      this.prisma.payment.findMany({
        where: { customerId: id },
        orderBy: [{ paidOn: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);
    return {
      generatedAt: new Date().toISOString(),
      customer,
      orders: orders.map((o) => ({
        deliveryDate: fromDate(o.deliveryDate),
        type: o.type,
        deliveryStatus: o.deliveryStatus,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        totalCents: o.totalCents,
        paidCents: o.paidCents,
        notes: o.notes,
        items: o.items.map((i) => ({
          product: i.product.name,
          unit: i.product.unit,
          quantity: i.quantity,
          unitPriceCents: i.unitPriceCents,
        })),
      })),
      payments: payments.map((p) => ({
        paidOn: fromDate(p.paidOn),
        amountCents: p.amountCents,
        method: p.method,
        notes: p.notes,
        voided: p.voidedAt !== null,
      })),
    };
  }

  /**
   * LGPD: removes whatever identifies the person (name, phone, address, free-text notes) and
   * deactivates the customer. Orders and payments stay, with their amounts, because the
   * business must keep its financial records; they just no longer point to anyone.
   * Irreversible. (Conscious exception to "payments are insert-only": only free text is cleared.)
   */
  async anonymize(id: string) {
    await this.find(id, false);
    return this.prisma.$transaction(async (tx) => {
      await tx.order.updateMany({ where: { customerId: id }, data: { notes: null } });
      await tx.payment.updateMany({ where: { customerId: id }, data: { notes: null } });
      const c = await tx.customer.update({
        where: { id },
        data: {
          name: `Cliente anonimizado ${id.slice(0, 8)}`,
          phone: null,
          address: null,
          notes: null,
          active: false,
        },
      });
      return toPublic(c);
    });
  }
}
