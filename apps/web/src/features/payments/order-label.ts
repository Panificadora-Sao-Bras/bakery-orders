import type { OpenOrder } from '@orders/shared';
import { dateBR } from '@/lib/format';

/** Human label of an open order; the opening balance has no items, only a "debt up to" date. */
export function openOrderLabel(o: Pick<OpenOrder, 'type' | 'deliveryDate'>) {
  return o.type === 'OPENING_BALANCE'
    ? `Saldo anterior (até ${dateBR(o.deliveryDate)})`
    : `Pedido de ${dateBR(o.deliveryDate)}`;
}

export const sumRemaining = (orders: Pick<OpenOrder, 'remainingCents'>[]) =>
  orders.reduce((sum, o) => sum + o.remainingCents, 0);
