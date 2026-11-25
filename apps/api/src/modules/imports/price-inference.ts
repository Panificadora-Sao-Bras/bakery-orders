/**
 * The sheet only has quantities and a total per order, never unit prices, and prices change
 * over time ("a partir daqui hamburguer é 30 e dog 26"). This finds the price list (tier) that
 * explains each order's total: candidates come from the sheet itself (single-product orders,
 * then the remaining product of mixed orders), then the orders are split into the longest runs
 * that share one price list.
 */

import { lineCents } from '@orders/shared';

export interface InferOrder {
  no: number;
  totalCents: number;
  items: { productId: string; quantity: number }[];
}

export interface InferredTier {
  prices: Record<string, number>;
  firstNo: number;
  lastNo: number;
  count: number;
  source: 'inferred' | 'system';
}

const MAX_VECTORS = 20000;
const MAX_CROSS = 400;
const TOP = 30;

const sum = (o: InferOrder, v: Record<string, number>) =>
  o.items.reduce((s, i) => s + lineCents(i.quantity, v[i.productId] ?? Number.NaN), 0);

const keyOf = (v: Record<string, number>, ids: string[]) => ids.map((id) => v[id]).join('|');

export function inferPriceTiers(
  orders: InferOrder[],
  currentPrices: Record<string, number>,
): { tiers: InferredTier[]; tierOf: number[] } {
  const ids = [...new Set(orders.flatMap((o) => o.items.map((i) => i.productId)))];
  // Candidate prices per product, weighted by how much evidence supports them.
  const weight = new Map<string, Map<number, number>>(ids.map((id) => [id, new Map()]));
  const add = (id: string, price: number, w: number) => {
    const m = weight.get(id)!;
    m.set(price, (m.get(price) ?? 0) + w);
  };
  const top = (id: string, n: number) =>
    [...weight.get(id)!.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map((e) => e[0]);

  /** Combinations of the best candidates of `list`, shrinking until it fits `limit`. */
  const cross = (list: string[], limit: number): Record<string, number>[] => {
    let n = TOP;
    const size = (k: number) => list.reduce((s, id) => s * Math.min(k, weight.get(id)!.size), 1);
    while (n > 1 && size(n) > limit) n--;
    let acc: Record<string, number>[] = [{}];
    for (const id of list) {
      const next: Record<string, number>[] = [];
      for (const base of acc) for (const p of top(id, n)) next.push({ ...base, [id]: p });
      acc = next;
    }
    return list.some((id) => weight.get(id)!.size === 0) ? [] : acc;
  };

  // 1) Single-product orders give the price directly (strongest evidence).
  for (const o of orders) {
    if (o.items.length !== 1) continue;
    const { productId, quantity } = o.items[0];
    if (o.totalCents > 0 && Number.isInteger(o.totalCents / quantity)) {
      add(productId, o.totalCents / quantity, 1000);
    }
  }
  for (const id of ids) if (currentPrices[id] !== undefined) add(id, currentPrices[id], 1);

  // 2) Mixed orders: the remaining product is what is left of the total (two passes).
  for (let pass = 0; pass < 2; pass++) {
    for (const o of orders) {
      if (o.items.length < 2) continue;
      for (const target of o.items) {
        const others = o.items.filter((i) => i.productId !== target.productId);
        for (const combo of cross(
          others.map((i) => i.productId),
          MAX_CROSS,
        )) {
          const rest =
            o.totalCents -
            others.reduce((s, i) => s + lineCents(i.quantity, combo[i.productId]), 0);
          if (rest > 0 && Number.isInteger(rest / target.quantity))
            add(target.productId, rest / target.quantity, 1);
        }
      }
    }
  }

  const vectors = cross(ids, MAX_VECTORS);
  const tiers: InferredTier[] = [];
  const tierIndex = new Map<string, number>();
  const tierOf: number[] = new Array(orders.length).fill(-1);
  const unmatched: number[] = [];

  const addToTier = (v: Record<string, number>, idx: number) => {
    const k = keyOf(v, ids);
    let t = tierIndex.get(k);
    if (t === undefined) {
      t = tiers.length;
      tierIndex.set(k, t);
      tiers.push({
        prices: { ...v },
        firstNo: orders[idx].no,
        lastNo: orders[idx].no,
        count: 0,
        source: 'inferred',
      });
    }
    const tier = tiers[t];
    tier.count++;
    tier.firstNo = Math.min(tier.firstNo, orders[idx].no);
    tier.lastNo = Math.max(tier.lastNo, orders[idx].no);
    tierOf[idx] = t;
  };

  const currentKey = ids.every((id) => currentPrices[id] !== undefined)
    ? ids.map((id) => currentPrices[id]).join('|')
    : null;

  let i = 0;
  let prevKey: string | null = null;
  while (i < orders.length) {
    let best: Record<string, number> | null = null;
    let bestLen = 0;
    for (const v of vectors ?? []) {
      let len = 0;
      while (i + len < orders.length && sum(orders[i + len], v) === orders[i + len].totalCents) {
        len++;
      }
      const k = keyOf(v, ids);
      const better =
        len > bestLen ||
        (len === bestLen &&
          len > 0 &&
          best !== null &&
          // tie: keep the previous price list, then the current system prices
          ((k === prevKey && keyOf(best, ids) !== prevKey) ||
            (keyOf(best, ids) !== prevKey && k === currentKey && keyOf(best, ids) !== currentKey)));
      if (better) {
        best = v;
        bestLen = len;
      }
    }
    if (!best || bestLen === 0) {
      unmatched.push(i);
      i++;
      continue;
    }
    for (let j = 0; j < bestLen; j++) addToTier(best, i + j);
    prevKey = keyOf(best, ids);
    i += bestLen;
  }

  // Orders no price list explains fall back to the current system prices (flagged by the UI).
  if (unmatched.length > 0) {
    const systemPrices = Object.fromEntries(ids.map((id) => [id, currentPrices[id] ?? 0]));
    const idx = tiers.length;
    tiers.push({
      prices: systemPrices,
      firstNo: orders[unmatched[0]].no,
      lastNo: orders[unmatched[unmatched.length - 1]].no,
      count: unmatched.length,
      source: 'system',
    });
    for (const u of unmatched) tierOf[u] = idx;
  }
  return { tiers, tierOf };
}
