import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Real prices in cents (Int). Names are data (kept in Portuguese).
const PRODUCTS = [
  { name: 'Pão de hambúrguer', unit: 'PCT', priceCents: 3000 },
  { name: 'Pão de cachorro-quente', unit: 'PCT', priceCents: 2700 },
  { name: 'Pão brioche', unit: 'PCT', priceCents: 1600 },
  { name: 'Pão gourmet', unit: 'PCT', priceCents: 1600 },
];

async function main() {
  const login = process.env.SEED_ADMIN_LOGIN ?? 'admin';
  const name = process.env.SEED_ADMIN_NAME ?? 'Administrador';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'admin123';

  const admin = await prisma.user.upsert({
    where: { login },
    update: {},
    create: { name, login, passwordHash: await argon2.hash(password), role: 'ADMIN' },
  });

  for (const p of PRODUCTS) {
    const existing = await prisma.product.findUnique({ where: { name: p.name } });
    if (existing) continue;

    // Product + price history in the same transaction.
    await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: { name: p.name, unit: p.unit, currentPriceCents: p.priceCents },
      });
      await tx.productPrice.create({
        data: {
          productId: product.id,
          priceCents: p.priceCents,
          changedById: admin.id,
        },
      });
    });
  }

  console.log(`Seed ok: admin "${login}" e ${PRODUCTS.length} produtos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
