import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerPayment, voidPayment, type Tx } from './ledger';

/**
 * Runs against a real Postgres (migrations applied). Opt-in: set TEST_DATABASE_URL, so the
 * suite never touches the development database by accident. Every test runs inside a
 * transaction that is rolled back at the end, so nothing is left behind.
 */
const url = process.env.TEST_DATABASE_URL;

class Rollback extends Error {}

describe.skipIf(!url)('payments ledger (database)', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function inRollback(fn: (tx: Tx) => Promise<void>) {
    try {
      await prisma.$transaction(
        async (tx) => {
          await fn(tx);
          throw new Rollback();
        },
        { timeout: 30_000 },
      );
    } catch (e) {
      if (!(e instanceof Rollback)) throw e;
    }
  }

  async function seed(tx: Tx, totals: number[]) {
    const user = await tx.user.create({
      data: { name: 'Test', login: `t-${crypto.randomUUID()}`, passwordHash: 'x', role: 'ADMIN' },
    });
    const customer = await tx.customer.create({ data: { name: 'Cliente teste' } });
    // one order per total, one day apart, oldest first
    const orders = [];
    for (const [i, totalCents] of totals.entries()) {
      orders.push(
        await tx.order.create({
          data: {
            customerId: customer.id,
            createdById: user.id,
            deliveryDate: new Date(`2026-03-${String(i + 1).padStart(2, '0')}T00:00:00.000Z`),
            deliveryStatus: 'DELIVERED',
            paymentMethod: 'ON_CREDIT',
            totalCents,
          },
        }),
      );
    }
    return { user, customer, orders };
  }

  const pay = (
    tx: Tx,
    s: Awaited<ReturnType<typeof seed>>,
    amountCents: number,
    orderIds?: string[],
  ) =>
    registerPayment(tx, {
      customerId: s.customer.id,
      amountCents,
      paidOn: '2026-03-20',
      method: 'PIX',
      orderIds,
      createdById: s.user.id,
    });

  const state = async (tx: Tx, orderId: string) =>
    tx.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { paidCents: true, paymentStatus: true, paidAt: true },
    });

  it('settles the oldest order first and leaves the next one partial', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000, 8_000]);
      await pay(tx, s, 12_000);

      expect(await state(tx, s.orders[0].id)).toMatchObject({
        paidCents: 10_000,
        paymentStatus: 'PAID',
      });
      expect(await state(tx, s.orders[1].id)).toMatchObject({
        paidCents: 2_000,
        paymentStatus: 'PARTIAL',
      });
      expect(await state(tx, s.orders[2].id)).toMatchObject({
        paidCents: 0,
        paymentStatus: 'PENDING',
      });
    }));

  it('keeps the allocations equal to the payment amount', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000]);
      const id = await pay(tx, s, 13_000);
      const allocations = await tx.paymentAllocation.findMany({ where: { paymentId: id } });
      expect(allocations.reduce((sum, a) => sum + a.amountCents, 0)).toBe(13_000);
    }));

  it('blocks a payment greater than the open balance (no customer credit)', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000]);
      await expect(pay(tx, s, 15_001)).rejects.toThrow(/maior que o saldo em aberto/);
      expect(await tx.payment.count({ where: { customerId: s.customer.id } })).toBe(0);
    }));

  it('accepts a payment of exactly the open balance and marks everything PAID', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000]);
      await pay(tx, s, 15_000);
      for (const o of s.orders) expect((await state(tx, o.id)).paymentStatus).toBe('PAID');
    }));

  it('rejects a payment when the customer has nothing open', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000]);
      await pay(tx, s, 10_000);
      await expect(pay(tx, s, 100)).rejects.toThrow(/não tem valores em aberto/);
    }));

  it('ignores canceled orders when distributing', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000]);
      await tx.order.update({
        where: { id: s.orders[0].id },
        data: { deliveryStatus: 'CANCELED' },
      });
      await expect(pay(tx, s, 6_000)).rejects.toThrow(/maior que o saldo em aberto/);
      await pay(tx, s, 5_000);
      expect((await state(tx, s.orders[0].id)).paidCents).toBe(0);
      expect((await state(tx, s.orders[1].id)).paymentStatus).toBe('PAID');
    }));

  it('restricts the distribution to the chosen orders', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000]);
      await pay(tx, s, 5_000, [s.orders[1].id]);
      expect((await state(tx, s.orders[0].id)).paidCents).toBe(0);
      expect((await state(tx, s.orders[1].id)).paymentStatus).toBe('PAID');
    }));

  it('rejects chosen orders that do not belong to the customer', () =>
    inRollback(async (tx) => {
      const a = await seed(tx, [10_000]);
      const b = await seed(tx, [10_000]);
      await expect(pay(tx, a, 1_000, [b.orders[0].id])).rejects.toThrow(/Algum pedido escolhido/);
    }));

  it('voiding restores the balance and the status, and never deletes the payment', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000, 5_000]);
      const id = await pay(tx, s, 12_000);
      await voidPayment(tx, id, s.user.id);

      for (const o of s.orders) {
        expect(await state(tx, o.id)).toMatchObject({
          paidCents: 0,
          paymentStatus: 'PENDING',
          paidAt: null,
        });
      }
      const payment = await tx.payment.findUniqueOrThrow({ where: { id } });
      expect(payment.voidedAt).not.toBeNull();
      expect(payment.voidedById).toBe(s.user.id);
    }));

  it('voiding one payment keeps what the other payments paid', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000]);
      await pay(tx, s, 3_000);
      const second = await pay(tx, s, 4_000);
      await voidPayment(tx, second, s.user.id);
      expect(await state(tx, s.orders[0].id)).toMatchObject({
        paidCents: 3_000,
        paymentStatus: 'PARTIAL',
      });
    }));

  it('cannot void the same payment twice', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000]);
      const id = await pay(tx, s, 1_000);
      await voidPayment(tx, id, s.user.id);
      await expect(voidPayment(tx, id, s.user.id)).rejects.toThrow(/já estornado/);
    }));

  it('allows paying again after a void', () =>
    inRollback(async (tx) => {
      const s = await seed(tx, [10_000]);
      const id = await pay(tx, s, 10_000);
      await voidPayment(tx, id, s.user.id);
      await pay(tx, s, 10_000);
      expect((await state(tx, s.orders[0].id)).paymentStatus).toBe('PAID');
    }));
});
