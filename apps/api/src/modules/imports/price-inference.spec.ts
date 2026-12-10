import { describe, expect, it } from 'vitest';
import { lineCents } from '@orders/shared';
import { inferPriceTiers, type InferOrder } from './price-inference';

const A = 'prod-a';
const B = 'prod-b';

const order = (no: number, price: number, qty: number, productId = A): InferOrder => ({
  no,
  totalCents: lineCents(qty, price),
  items: [{ productId, quantity: qty }],
});

describe('inferPriceTiers', () => {
  it('finds a single price list when the price never changed', () => {
    const orders = [order(1, 2500, 2), order(2, 2500, 3), order(3, 2500, 0.5), order(4, 2500, 4)];
    const { tiers, tierOf } = inferPriceTiers(orders, { [A]: 2500 });
    expect(tiers).toHaveLength(1);
    expect(tiers[0].prices[A]).toBe(2500);
    expect(tiers[0].count).toBe(4);
    expect(tierOf).toEqual([0, 0, 0, 0]);
  });

  it('splits the orders where the price changed', () => {
    const orders = [
      order(1, 2500, 2),
      order(2, 2500, 3),
      order(3, 2500, 4),
      order(4, 2800, 2),
      order(5, 2800, 3),
      order(6, 2800, 4),
    ];
    const { tiers, tierOf } = inferPriceTiers(orders, { [A]: 2800 });
    expect(tiers.map((t) => t.prices[A])).toEqual([2500, 2800]);
    expect(tierOf).toEqual([0, 0, 0, 1, 1, 1]);
  });

  it('explains every order total with the price list of its tier', () => {
    const orders = [order(1, 2500, 2), order(2, 2500, 5), order(3, 2800, 1.5), order(4, 2800, 3)];
    const { tiers, tierOf } = inferPriceTiers(orders, { [A]: 2800 });
    orders.forEach((o, i) => {
      const prices = tiers[tierOf[i]].prices;
      const total = o.items.reduce((s, it) => s + lineCents(it.quantity, prices[it.productId]), 0);
      expect(total).toBe(o.totalCents);
    });
  });

  it('handles several products in the same sheet', () => {
    const orders: InferOrder[] = [
      order(1, 2500, 2, A),
      order(2, 1200, 4, B),
      {
        no: 3,
        totalCents: lineCents(1, 2500) + lineCents(2, 1200),
        items: [
          { productId: A, quantity: 1 },
          { productId: B, quantity: 2 },
        ],
      },
    ];
    const { tiers } = inferPriceTiers(orders, { [A]: 2500, [B]: 1200 });
    expect(tiers).toHaveLength(1);
    expect(tiers[0].prices).toEqual({ [A]: 2500, [B]: 1200 });
  });
});
