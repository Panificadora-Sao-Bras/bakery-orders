import { Prisma } from '@prisma/client';
import type { OpenOrder } from '@orders/shared';
import { fromDate, todayMaceio } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

/** Open balance of one order: total - paid. */
export interface OpenOrderRow extends OpenOrder {
  customerId: string;
  customerName: string;
  customerPhone: string | null;
}

/**
 * Open orders (not canceled, with a remaining balance), oldest first. Opening balances
 * come first because their reference date is older. `customerIds` empty = every customer.
 */
export async function loadOpenOrders(
  db: PrismaService | Prisma.TransactionClient,
  customerIds: string[] = [],
): Promise<OpenOrderRow[]> {
  const today = todayMaceio();
  const orders = await db.order.findMany({
    where: {
      deliveryStatus: { not: 'CANCELED' },
      paymentStatus: { in: ['PENDING', 'PARTIAL'] },
      ...(customerIds.length ? { customerId: { in: customerIds } } : {}),
    },
    orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'asc' }],
    include: { customer: { select: { id: true, name: true, phone: true } } },
  });
  return orders.map((o) => {
    const due = o.dueDate ? fromDate(o.dueDate) : null;
    const remaining = o.totalCents - o.paidCents;
    return {
      id: o.id,
      type: o.type,
      deliveryDate: fromDate(o.deliveryDate),
      dueDate: due,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      totalCents: o.totalCents,
      paidCents: o.paidCents,
      remainingCents: remaining,
      overdue: o.paymentMethod === 'ON_CREDIT' && due !== null && due < today && remaining > 0,
      customerId: o.customer.id,
      customerName: o.customer.name,
      customerPhone: o.customer.phone,
    };
  });
}

/** Strips the customer columns, keeping only what the contract exposes per order. */
export const toOpenOrder = ({
  customerId: _c,
  customerName: _n,
  customerPhone: _p,
  ...order
}: OpenOrderRow): OpenOrder => order;
