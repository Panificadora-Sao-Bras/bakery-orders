import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Product } from '@prisma/client';
import type { ChangePriceInput, CreateProductInput, UpdateProductInput } from '@orders/shared';
import { PrismaService } from '../../prisma/prisma.service';

const toPublic = (p: Product) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  unit: p.unit,
  currentPriceCents: p.currentPriceCents,
  costCents: p.costCents,
  active: p.active,
  createdAt: p.createdAt.toISOString(),
  updatedAt: p.updatedAt.toISOString(),
});

const handleNameConflict = (e: unknown) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('Já existe um produto com esse nome');
  }
  throw e;
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(includeInactive: boolean) {
    const products = await this.prisma.product.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: { name: 'asc' },
    });
    return products.map(toPublic);
  }

  async find(id: string, activeOnly: boolean) {
    const p = await this.prisma.product.findUnique({ where: { id } });
    if (!p || (activeOnly && !p.active)) throw new NotFoundException('Produto não encontrado');
    return toPublic(p);
  }

  async priceHistory(id: string) {
    await this.find(id, false);
    const prices = await this.prisma.productPrice.findMany({
      where: { productId: id },
      orderBy: { effectiveFrom: 'desc' },
      include: { changedBy: { select: { id: true, name: true } } },
    });
    return prices.map((p) => ({
      id: p.id,
      productId: p.productId,
      priceCents: p.priceCents,
      effectiveFrom: p.effectiveFrom.toISOString(),
      changedBy: p.changedBy,
    }));
  }

  async create(dto: CreateProductInput, userId: string) {
    try {
      // Product + first price history row in the same transaction.
      const product = await this.prisma.$transaction(async (tx) => {
        const created = await tx.product.create({
          data: {
            name: dto.name,
            description: dto.description ?? null,
            unit: dto.unit,
            currentPriceCents: dto.priceCents,
            costCents: dto.costCents ?? null,
          },
        });
        await tx.productPrice.create({
          data: {
            productId: created.id,
            priceCents: dto.priceCents,
            changedById: userId,
          },
        });
        return created;
      });
      return toPublic(product);
    } catch (e) {
      return handleNameConflict(e);
    }
  }

  async update(id: string, dto: UpdateProductInput) {
    await this.find(id, false);
    try {
      const p = await this.prisma.product.update({ where: { id }, data: dto });
      return toPublic(p);
    } catch (e) {
      return handleNameConflict(e);
    }
  }

  async changePrice(id: string, dto: ChangePriceInput, userId: string) {
    await this.find(id, false);
    // Insert-only into product_prices + copy into products, atomic.
    const product = await this.prisma.$transaction(async (tx) => {
      await tx.productPrice.create({
        data: { productId: id, priceCents: dto.priceCents, changedById: userId },
      });
      return tx.product.update({
        where: { id },
        data: { currentPriceCents: dto.priceCents },
      });
    });
    return toPublic(product);
  }
}
