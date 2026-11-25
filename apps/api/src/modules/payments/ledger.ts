import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma, PaymentStatus } from '@prisma/client';
import type { ReceivedMethod } from '@orders/shared';
import { todayMaceio } from '../../common/dates';
import { brl } from '../../common/format';

export type Tx = Prisma.TransactionClient;

/**
 * Transactions that move money run several queries per order, one after another. The API (Render)
 * and the database (Neon) are far apart, so the Prisma default (5 s) is not enough when a payment
 * settles many orders: it failed with a 500. Same idea as the import (see imports.service.ts).
 */
export const LEDGER_TX_OPTIONS = { timeout: 60_000, maxWait: 15_000 } as const;

/** paid == 0 -> PENDING; 0 < paid < total -> PARTIAL; paid >= total -> PAID. */
export const derivePaymentStatus = (totalCents: number, paidCents: number): PaymentStatus =>
  paidCents <= 0 ? 'PENDING' : paidCents >= totalCents ? 'PAID' : 'PARTIAL';

/** Moment stored in orders.paid_at for a payment made on `paidOn` (noon in Maceio when backdated). */
export const paidAtFor = (paidOn: string): Date =>
  paidOn === todayMaceio() ? new Date() : new Date(`${paidOn}T15:00:00.000Z`);

/** Serializes concurrent money movements of the same customer inside the transaction. */
async function lockCustomer(tx: Tx, customerId: string) {
  await tx.$queryRaw`SELECT id FROM customers WHERE id = ${customerId}::uuid FOR UPDATE`;
}

/**
 * Recomputes the cache of one order from its allocations (non-voided payments only):
 * paidCents, paymentStatus and paidAt. Used by create AND void, in the same transaction.
 */
export async function recalcOrder(tx: Tx, orderId: string, completedAt: Date = new Date()) {
  const agg = await tx.paymentAllocation.aggregate({
    where: { orderId, payment: { voidedAt: null } },
    _sum: { amountCents: true },
  });
  const paid = agg._sum.amountCents ?? 0;
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: { totalCents: true, paymentStatus: true, paidAt: true },
  });
  const status = derivePaymentStatus(order.totalCents, paid);
  await tx.order.update({
    where: { id: orderId },
    data: {
      paidCents: paid,
      paymentStatus: status,
      // keeps the original moment if it was already fully paid; clears it otherwise
      paidAt:
        status === 'PAID'
          ? order.paymentStatus === 'PAID' && order.paidAt
            ? order.paidAt
            : completedAt
          : null,
    },
  });
}

export interface RegisterPaymentArgs {
  customerId: string;
  amountCents: number;
  paidOn: string;
  method: ReceivedMethod;
  notes?: string | null;
  /** Restricts the distribution to these orders (still oldest first among them). */
  orderIds?: string[];
  createdById: string;
}

/**
 * Registers a payment and spreads it over the customer's open orders, oldest first
 * (deliveryDate, then createdAt). Never exceeds the open balance of the candidate orders.
 * Must run inside a transaction. Returns the new payment id.
 */
export async function registerPayment(tx: Tx, a: RegisterPaymentArgs): Promise<string> {
  const customer = await tx.customer.findUnique({ where: { id: a.customerId } });
  if (!customer) throw new NotFoundException('Cliente não encontrado');
  await lockCustomer(tx, a.customerId);

  const candidates = await tx.order.findMany({
    where: {
      customerId: a.customerId,
      deliveryStatus: { not: 'CANCELED' },
      paymentStatus: { in: ['PENDING', 'PARTIAL'] },
      ...(a.orderIds?.length ? { id: { in: a.orderIds } } : {}),
    },
    orderBy: [{ deliveryDate: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, totalCents: true, paidCents: true },
  });

  if (a.orderIds?.length) {
    const found = new Set(candidates.map((o) => o.id));
    if (a.orderIds.some((id) => !found.has(id))) {
      throw new BadRequestException(
        'Algum pedido escolhido não é deste cliente, está cancelado ou já foi quitado',
      );
    }
  }

  const openCents = candidates.reduce((s, o) => s + (o.totalCents - o.paidCents), 0);
  if (openCents === 0) {
    throw new BadRequestException(
      a.orderIds?.length
        ? 'Os pedidos escolhidos já estão quitados'
        : 'O cliente não tem valores em aberto',
    );
  }
  if (a.amountCents > openCents) {
    throw new BadRequestException(
      `Valor maior que o saldo em aberto (${brl(openCents)}). Informe até ${brl(openCents)}.`,
    );
  }

  let left = a.amountCents;
  const allocations: { orderId: string; amountCents: number }[] = [];
  for (const o of candidates) {
    if (left === 0) break;
    const take = Math.min(left, o.totalCents - o.paidCents);
    if (take > 0) {
      allocations.push({ orderId: o.id, amountCents: take });
      left -= take;
    }
  }

  const payment = await tx.payment.create({
    data: {
      customerId: a.customerId,
      amountCents: a.amountCents,
      paidOn: new Date(`${a.paidOn}T00:00:00.000Z`),
      method: a.method,
      notes: a.notes ?? null,
      createdById: a.createdById,
      allocations: { create: allocations },
    },
  });

  const completedAt = paidAtFor(a.paidOn);
  for (const al of allocations) await recalcOrder(tx, al.orderId, completedAt);
  return payment.id;
}

/** Voids a payment (never deletes) and restores the balance of the orders it had paid. */
export async function voidPayment(tx: Tx, paymentId: string, userId: string) {
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    include: { allocations: true },
  });
  if (!payment) throw new NotFoundException('Pagamento não encontrado');
  if (payment.voidedAt) throw new BadRequestException('Pagamento já estornado');

  await lockCustomer(tx, payment.customerId);
  await tx.payment.update({
    where: { id: paymentId },
    data: { voidedAt: new Date(), voidedById: userId },
  });
  for (const al of payment.allocations) await recalcOrder(tx, al.orderId);
}
