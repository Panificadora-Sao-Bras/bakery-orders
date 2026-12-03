import type { Metrics, ReportFilters } from '@orders/shared';
import { daysBetween, fromDate, toDate, todayMaceio } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

const DAY = 86400000;
const addDays = (iso: string, n: number) => fromDate(new Date(toDate(iso).getTime() + n * DAY));
const daysApart = (a: string, b: string) =>
  Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);
const weekday = (iso: string) => toDate(iso).getUTCDay();
/** Monday of the week of `iso`. */
const weekStart = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7));

/** Totals of one period: sums only, used for the current period and the one before it. */
async function totals(prisma: PrismaService, f: ReportFilters) {
  const customer = f.customerIds.length ? { customerId: { in: f.customerIds } } : {};
  const orderWhere = {
    ...customer,
    deliveryDate: { gte: toDate(f.from), lte: toDate(f.to) },
    deliveryStatus: { not: 'CANCELED' as const },
    type: 'REGULAR' as const,
  };
  const [orders, bags, received, buyers] = await Promise.all([
    prisma.order.aggregate({ where: orderWhere, _sum: { totalCents: true }, _count: true }),
    prisma.orderItem.aggregate({ where: { order: orderWhere }, _sum: { quantity: true } }),
    prisma.payment.aggregate({
      where: {
        ...customer,
        voidedAt: null,
        paidOn: { gte: toDate(f.from), lte: toDate(f.to) },
      },
      _sum: { amountCents: true },
    }),
    prisma.order.groupBy({ by: ['customerId'], where: orderWhere, orderBy: { customerId: 'asc' } }),
  ]);
  return {
    buyerCount: buyers.length,
    invoicedCents: orders._sum.totalCents ?? 0,
    receivedCents: received._sum.amountCents ?? 0,
    bags: bags._sum.quantity ?? 0,
    orderCount: orders._count,
  };
}

/** `f` already has the real period (for "Tudo", the start found by the caller). */
export async function loadMetrics(
  prisma: PrismaService,
  f: ReportFilters,
  all: boolean,
): Promise<Metrics> {
  const customer = f.customerIds.length ? { customerId: { in: f.customerIds } } : {};
  const orderWhere = {
    ...customer,
    deliveryDate: { gte: toDate(f.from), lte: toDate(f.to) },
    deliveryStatus: { not: 'CANCELED' as const },
    type: 'REGULAR' as const,
  };

  const length = daysBetween(f.from, f.to).length;
  const previous = all ? null : { from: addDays(f.from, -length), to: addDays(f.from, -1) };

  const [current, before, items, creditSum, allocations, history] = await Promise.all([
    totals(prisma, f),
    previous ? totals(prisma, { ...f, ...previous }) : Promise.resolve(null),
    prisma.orderItem.findMany({
      where: { order: orderWhere },
      select: { quantity: true, order: { select: { deliveryDate: true } } },
    }),
    prisma.order.aggregate({
      where: { ...orderWhere, paymentMethod: 'ON_CREDIT' },
      _sum: { totalCents: true },
    }),
    prisma.paymentAllocation.findMany({
      where: {
        payment: {
          ...customer,
          voidedAt: null,
          paidOn: { gte: toDate(f.from), lte: toDate(f.to) },
        },
        order: { type: 'REGULAR', deliveryStatus: { not: 'CANCELED' } },
      },
      select: {
        amountCents: true,
        payment: { select: { paidOn: true } },
        order: { select: { deliveryDate: true } },
      },
    }),
    prisma.order.findMany({
      where: {
        ...customer,
        type: 'REGULAR',
        deliveryStatus: { not: 'CANCELED' },
        customer: { active: true },
      },
      select: {
        customerId: true,
        deliveryDate: true,
        customer: { select: { name: true, phone: true } },
      },
    }),
  ]);

  const pair = (key: keyof typeof current) => ({
    current: current[key],
    previous: before ? before[key] : null,
  });

  // Bags per weekday and per week.
  const byWeekday = new Array<number>(7).fill(0);
  const byWeek = new Map<string, number>();
  for (const i of items) {
    const d = fromDate(i.order.deliveryDate);
    byWeekday[weekday(d)] += i.quantity;
    const w = weekStart(d);
    byWeek.set(w, (byWeek.get(w) ?? 0) + i.quantity);
  }
  const occurrences = new Array<number>(7).fill(0);
  for (const d of daysBetween(f.from, f.to)) occurrences[weekday(d)] += 1;
  const weekdays = byWeekday.map((bags, w) => ({
    weekday: w,
    bags,
    days: occurrences[w],
    avgBags: occurrences[w] ? bags / occurrences[w] : 0,
  }));

  const weekly: Metrics['weekly'] = [];
  for (let w = weekStart(f.from); w <= f.to; w = addDays(w, 7)) {
    weekly.push({ weekStart: w, bags: byWeek.get(w) ?? 0 });
  }

  // Days from delivery to payment, weighted by the amount each payment settled.
  let weighted = 0;
  let paid = 0;
  for (const a of allocations) {
    const days = Math.max(0, daysApart(fromDate(a.order.deliveryDate), fromDate(a.payment.paidOn)));
    weighted += a.amountCents * days;
    paid += a.amountCents;
  }

  // Customers whose silence is much longer than their usual gap between orders.
  const today = todayMaceio();
  const perCustomer = new Map<string, { name: string; phone: string | null; days: Set<string> }>();
  for (const o of history) {
    const e = perCustomer.get(o.customerId) ?? {
      name: o.customer.name,
      phone: o.customer.phone,
      days: new Set<string>(),
    };
    e.days.add(fromDate(o.deliveryDate));
    perCustomer.set(o.customerId, e);
  }
  const atRisk: Metrics['atRisk'] = [];
  for (const [customerId, c] of perCustomer) {
    const days = [...c.days].sort().slice(-10); // the last 10 order days
    if (days.length < 4) continue; // too little history to know their rhythm
    const avgGap = daysApart(days[0], days[days.length - 1]) / (days.length - 1);
    const last = days[days.length - 1];
    const silence = daysApart(last, today);
    if (silence >= 7 && silence <= 120 && silence >= 2 * avgGap) {
      atRisk.push({
        customerId,
        name: c.name,
        phone: c.phone,
        lastOrderDate: last,
        daysSince: silence,
        avgGapDays: Math.round(avgGap * 10) / 10,
      });
    }
  }
  atRisk.sort((a, b) => b.daysSince / b.avgGapDays - a.daysSince / a.avgGapDays);

  const creditCents = creditSum._sum.totalCents ?? 0;
  return {
    period: { from: f.from, to: f.to },
    previous,
    comparison: {
      invoicedCents: pair('invoicedCents'),
      receivedCents: pair('receivedCents'),
      bags: pair('bags'),
      orderCount: pair('orderCount'),
      buyerCount: pair('buyerCount'),
    },
    weekdays,
    weekly: weekly.slice(-26),
    payment: {
      avgDaysToPay: paid > 0 ? Math.round((weighted / paid) * 10) / 10 : null,
      creditShare: current.invoicedCents > 0 ? creditCents / current.invoicedCents : null,
      creditCents,
      invoicedCents: current.invoicedCents,
    },
    atRisk,
  };
}
