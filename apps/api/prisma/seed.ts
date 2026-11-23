import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

// Preços em centavos (Int). Valores de exemplo.
const PRODUTOS = [
  { nome: 'Pão de hambúrguer', unidade: 'PCT', precoCentavos: 600 },
  { nome: 'Pão de cachorro-quente', unidade: 'PCT', precoCentavos: 550 },
  { nome: 'Pão brioche', unidade: 'PCT', precoCentavos: 900 },
  { nome: 'Pão gourmet', unidade: 'PCT', precoCentavos: 1200 },
  { nome: 'Pão francês', unidade: 'UN', precoCentavos: 80 },
];

async function main() {
  const login = process.env.SEED_ADMIN_LOGIN ?? 'admin';
  const nome = process.env.SEED_ADMIN_NOME ?? 'Administrador';
  const senha = process.env.SEED_ADMIN_SENHA ?? 'admin123';

  const admin = await prisma.usuario.upsert({
    where: { login },
    update: {},
    create: { nome, login, senhaHash: await argon2.hash(senha), papel: 'ADMIN' },
  });

  for (const p of PRODUTOS) {
    const existente = await prisma.produto.findUnique({ where: { nome: p.nome } });
    if (existente) continue;

    // Produto + histórico de preço na mesma transação.
    await prisma.$transaction(async (tx) => {
      const produto = await tx.produto.create({
        data: { nome: p.nome, unidade: p.unidade, precoAtualCentavos: p.precoCentavos },
      });
      await tx.produtoPreco.create({
        data: {
          produtoId: produto.id,
          precoCentavos: p.precoCentavos,
          alteradoPorId: admin.id,
        },
      });
    });
  }

  console.log(`Seed ok: admin "${login}" e ${PRODUTOS.length} produtos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
