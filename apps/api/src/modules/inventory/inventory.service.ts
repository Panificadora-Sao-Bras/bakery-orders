import { Injectable, NotFoundException } from '@nestjs/common';
import type { CreateProductionEntryInput } from '@orders/shared';
import { fromDate, todayMaceio, toDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One row per product: cost vs. sale price, plus stock on hand computed as
   * produced (ever) minus sold (non-canceled order items, ever). Nothing stored.
   */
  async list() {
    const today = todayMaceio();
    const [products, produced, sold] = await Promise.all([
      this.prisma.product.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.productionEntry.findMany({
        select: { productId: true, date: true, quantityProduced: true },
      }),
      this.prisma.orderItem.findMany({
        where: { order: { deliveryStatus: { not: 'CANCELED' } } },
        select: { productId: true, quantity: true },
      }),
    ]);

    const producedTotal = new Map<string, number>();
    const producedToday = new Map<string, number>();
    for (const p of produced) {
      producedTotal.set(p.productId, (producedTotal.get(p.productId) ?? 0) + p.quantityProduced);
      if (fromDate(p.date) === today) {
        producedToday.set(p.productId, (producedToday.get(p.productId) ?? 0) + p.quantityProduced);
      }
    }
    const soldTotal = new Map<string, number>();
    for (const i of sold)
      soldTotal.set(i.productId, (soldTotal.get(i.productId) ?? 0) + i.quantity);

    return products.map((p) => {
      const producedQty = producedTotal.get(p.id) ?? 0;
      const soldQty = soldTotal.get(p.id) ?? 0;
      return {
        productId: p.id,
        name: p.name,
        unit: p.unit,
        active: p.active,
        costCents: p.costCents,
        currentPriceCents: p.currentPriceCents,
        producedTotal: producedQty,
        soldTotal: soldQty,
        stockOnHand: producedQty - soldQty,
        producedToday: producedToday.get(p.id) ?? 0,
      };
    });
  }

  async listEntries(
    productId: string | undefined,
    from: string | undefined,
    to: string | undefined,
  ) {
    const entries = await this.prisma.productionEntry.findMany({
      where: {
        ...(productId && { productId }),
        ...((from || to) && {
          date: { ...(from && { gte: toDate(from) }), ...(to && { lte: toDate(to) }) },
        }),
      },
      orderBy: { date: 'desc' },
      include: {
        product: { select: { name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });
    return entries.map((e) => ({
      id: e.id,
      productId: e.productId,
      productName: e.product.name,
      date: fromDate(e.date),
      quantityProduced: e.quantityProduced,
      createdBy: e.createdBy,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  async createEntry(dto: CreateProductionEntryInput, userId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('Produto não encontrado');
    const e = await this.prisma.productionEntry.create({
      data: {
        productId: dto.productId,
        date: toDate(dto.date),
        quantityProduced: dto.quantityProduced,
        createdById: userId,
      },
      include: {
        product: { select: { name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });
    return {
      id: e.id,
      productId: e.productId,
      productName: e.product.name,
      date: fromDate(e.date),
      quantityProduced: e.quantityProduced,
      createdBy: e.createdBy,
      createdAt: e.createdAt.toISOString(),
    };
  }
}
