import { Prisma } from '@prisma/client';
import type { Payment, ReceivedMethod } from '@orders/shared';
import { fromDate } from '../../common/dates';

export const paymentInclude = {
  customer: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  allocations: {
    include: { order: { select: { type: true, deliveryDate: true } } },
    orderBy: { order: { deliveryDate: 'asc' } },
  },
} satisfies Prisma.PaymentInclude;

export type PaymentDb = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;

export const toPayment = (p: PaymentDb): Payment => ({
  id: p.id,
  customer: p.customer,
  amountCents: p.amountCents,
  paidOn: fromDate(p.paidOn),
  method: p.method as ReceivedMethod, // the API only ever stores CASH | PIX | CARD
  notes: p.notes,
  createdBy: p.createdBy,
  createdAt: p.createdAt.toISOString(),
  voidedAt: p.voidedAt ? p.voidedAt.toISOString() : null,
  allocations: p.allocations.map((a) => ({
    orderId: a.orderId,
    orderType: a.order.type,
    deliveryDate: fromDate(a.order.deliveryDate),
    amountCents: a.amountCents,
  })),
});
