import { lineCents, type ImportCommitInput, type ReceivedMethod } from '@orders/shared';
import { addDays } from '@/lib/format';
import type { ChatMessage } from './parse-chat';

export interface Line {
  productId: string;
  quantity: number;
  /** Unit price in cents chosen by the admin (starts at the product's current price). */
  unitPriceCents: number;
}

/** What the admin decided for one message. Messages without an entry are ignored. */
export type Entry = { kind: 'order'; lines: Line[] } | { kind: 'payment'; amountCents: number };

export type Entries = Record<string, Entry>;

export interface ChatOrder {
  date: string;
  items: Line[];
  totalCents: number;
}

export interface ChatPayment {
  date: string;
  amountCents: number;
}

export interface ChatReview {
  orders: ChatOrder[];
  payments: ChatPayment[];
  ordersCents: number;
  paymentsCents: number;
  problems: string[];
}

export const isHalf = (n: number) => Number.isFinite(n) && n > 0 && (n * 2) % 1 === 0;

/**
 * Groups the classified messages: one order per day (same product at the same price is
 * summed), one payment per message.
 */
export function review(messages: ChatMessage[], entries: Entries): ChatReview {
  const byDay = new Map<string, Map<string, Line>>();
  const payments: ChatPayment[] = [];

  for (const m of messages) {
    const e = entries[m.id];
    if (!e) continue;
    if (e.kind === 'payment') {
      payments.push({ date: m.date, amountCents: e.amountCents });
      continue;
    }
    const day = byDay.get(m.date) ?? new Map<string, Line>();
    for (const l of e.lines) {
      const key = `${l.productId}|${l.unitPriceCents}`;
      const prev = day.get(key);
      day.set(key, prev ? { ...prev, quantity: prev.quantity + l.quantity } : { ...l });
    }
    byDay.set(m.date, day);
  }

  const orders: ChatOrder[] = [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, lines]) => {
      const items = [...lines.values()];
      const totalCents = items.reduce((sum, i) => sum + lineCents(i.quantity, i.unitPriceCents), 0);
      return { date, items, totalCents };
    });
  payments.sort((a, b) => a.date.localeCompare(b.date));

  const problems: string[] = [];
  if (orders.length === 0 && payments.length === 0) problems.push('Nada classificado ainda.');

  return {
    orders,
    payments,
    ordersCents: orders.reduce((s, o) => s + o.totalCents, 0),
    paymentsCents: payments.reduce((s, p) => s + p.amountCents, 0),
    problems,
  };
}

export function toCommit(
  customerId: string,
  r: ChatReview,
  method: ReceivedMethod,
  openingCents: number,
): ImportCommitInput {
  const firstDate = [...r.orders.map((o) => o.date), ...r.payments.map((p) => p.date)].sort()[0];
  return {
    customer: { mode: 'existing', id: customerId },
    paymentMethod: method,
    // Debt from before the conversation: dated the day before the first record.
    openingBalance:
      openingCents > 0 && firstDate
        ? { amountCents: openingCents, referenceDate: addDays(firstDate, -1) }
        : null,
    orders: r.orders.map((o) => ({
      date: o.date,
      expectedTotalCents: o.totalCents,
      note: 'WhatsApp',
      items: o.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        unitPriceCents: i.unitPriceCents,
      })),
    })),
    payments: r.payments.map((p) => ({ date: p.date, amountCents: p.amountCents })),
  };
}
