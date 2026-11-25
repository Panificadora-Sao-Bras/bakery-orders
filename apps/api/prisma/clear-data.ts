// One-off cleanup: removes orders, payments, customers and every user except the main admin.
// Products are reset to the 4 real ones with a single current price each (price history is wiped). Usage: pnpm --filter api exec tsx prisma/clear-data.ts --yes
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

// Real prices in cents (Int).
const PRICES: Record<string, number> = {
  'Pão de hambúrguer': 3000,
  'Pão de cachorro-quente': 2700,
  'Pão brioche': 1600,
  'Pão gourmet': 1600,
};

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const login = process.env.SEED_ADMIN_LOGIN ?? 'admin';
  const host = new URL(process.env.DATABASE_URL ?? '').host;
  const admin = await prisma.user.findUnique({ where: { login } });
  if (!admin) throw new Error(`Admin "${login}" not found; aborting.`);

  console.log(`Target database host: ${host}`);
  if (!process.argv.includes('--yes')) {
    console.log('Dry run. Pass --yes to delete.');
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const allocations = await tx.paymentAllocation.deleteMany();
    const payments = await tx.payment.deleteMany();
    const items = await tx.orderItem.deleteMany();
    const orders = await tx.order.deleteMany();
    const customers = await tx.customer.deleteMany();
    // Wipe price history, drop non-standard products and re-insert one current price each.
    const prices = await tx.productPrice.deleteMany();
    const products = await tx.product.deleteMany({
      where: { name: { notIn: Object.keys(PRICES) } },
    });
    for (const [name, priceCents] of Object.entries(PRICES)) {
      const product = await tx.product.update({
        where: { name },
        data: { currentPriceCents: priceCents, active: true },
      });
      await tx.productPrice.create({
        data: { productId: product.id, priceCents, changedById: admin.id },
      });
    }
    const users = await tx.user.deleteMany({ where: { id: { not: admin.id } } });
    return { prices, products, allocations, payments, items, orders, customers, users };
  });
  console.log('Deleted:', Object.fromEntries(Object.entries(result).map(([k, v]) => [k, v.count])));
}

main().finally(() => prisma.$disconnect());
