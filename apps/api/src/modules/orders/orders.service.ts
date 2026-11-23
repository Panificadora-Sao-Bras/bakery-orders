import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AuthenticatedUser,
  CreateOrderInput,
  OrderFilters,
  UpdateDeliveryInput,
  UpdatePaymentInput,
} from '@orders/shared';
import { fromDate, toDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';

const summaryInclude = {
  customer: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.OrderInclude;

const fullInclude = {
  ...summaryInclude,
  items: { include: { product: { select: { name: true, unit: true } } } },
} satisfies Prisma.OrderInclude;

type OrderSummaryDb = Prisma.OrderGetPayload<{ include: typeof summaryInclude }>;
type OrderFullDb = Prisma.OrderGetPayload<{ include: typeof fullInclude }>;

const base = (o: OrderSummaryDb) => ({
  id: o.id,
  customer: o.customer,
  createdBy: o.createdBy,
  deliveryDate: fromDate(o.deliveryDate),
  deliveryStatus: o.deliveryStatus,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod,
  dueDate: o.dueDate ? fromDate(o.dueDate) : null,
  paidAt: o.paidAt ? o.paidAt.toISOString() : null,
  totalCents: o.totalCents,
  notes: o.notes,
  createdAt: o.createdAt.toISOString(),
});

const full = (o: OrderFullDb) => ({
  ...base(o),
  items: o.items.map((i) => ({
    id: i.id,
    productId: i.productId,
    productName: i.product.name,
    unit: i.product.unit,
    quantity: i.quantity,
    unitPriceCents: i.unitPriceCents,
    subtotalCents: i.quantity * i.unitPriceCents,
  })),
});

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateOrderInput, user: AuthenticatedUser) {
    if (dto.id && (await this.prisma.order.findUnique({ where: { id: dto.id } }))) {
      throw new ConflictException('Pedido já registrado');
    }

    const customer = await this.prisma.customer.findUnique({ where: { id: dto.customerId } });
    if (!customer) throw new BadRequestException('Cliente não encontrado');
    if (!customer.active) throw new BadRequestException('Cliente inativo');

    const ids = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({ where: { id: { in: ids } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    for (const item of dto.items) {
      const p = byId.get(item.productId);
      if (!p) throw new BadRequestException('Produto não encontrado');
      if (!p.active) throw new BadRequestException(`Produto inativo: ${p.name}`);
    }

    // Current price copied now; total computed here (never comes from the client).
    const items = dto.items.map((i) => ({
      productId: i.productId,
      quantity: i.quantity,
      unitPriceCents: byId.get(i.productId)!.currentPriceCents,
    }));
    const totalCents = items.reduce((s, i) => s + i.quantity * i.unitPriceCents, 0);

    try {
      const order = await this.prisma.$transaction((tx) =>
        tx.order.create({
          data: {
            ...(dto.id ? { id: dto.id } : {}),
            customerId: dto.customerId,
            createdById: user.id,
            deliveryDate: toDate(dto.deliveryDate),
            paymentMethod: dto.paymentMethod,
            dueDate: dto.dueDate ? toDate(dto.dueDate) : null,
            deliveryStatus: dto.delivered ? 'DELIVERED' : 'PENDING',
            paymentStatus: dto.paid ? 'PAID' : 'PENDING',
            paidAt: dto.paid ? new Date() : null,
            totalCents,
            notes: dto.notes ?? null,
            items: { create: items },
          },
          include: fullInclude,
        }),
      );
      return full(order);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Pedido já registrado');
      }
      throw e;
    }
  }

  async list(f: OrderFilters, user: AuthenticatedUser) {
    const where: Prisma.OrderWhereInput = {
      ...(user.role === 'ADMIN' ? {} : { createdById: user.id }),
      ...(f.customerId ? { customerId: f.customerId } : {}),
      ...(f.deliveryStatus ? { deliveryStatus: f.deliveryStatus } : {}),
      ...(f.paymentStatus ? { paymentStatus: f.paymentStatus } : {}),
      ...(f.paymentMethod ? { paymentMethod: f.paymentMethod } : {}),
      ...(f.from || f.to
        ? {
            deliveryDate: {
              ...(f.from ? { gte: toDate(f.from) } : {}),
              ...(f.to ? { lte: toDate(f.to) } : {}),
            },
          }
        : {}),
    };
    const [total, orders] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        orderBy: [{ deliveryDate: 'desc' }, { createdAt: 'desc' }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        include: { ...summaryInclude, _count: { select: { items: true } } },
      }),
    ]);
    return {
      items: orders.map((o) => ({ ...base(o), itemCount: o._count.items })),
      total,
      page: f.page,
      pageSize: f.pageSize,
    };
  }

  private async load(id: string, user?: AuthenticatedUser) {
    const o = await this.prisma.order.findUnique({ where: { id }, include: fullInclude });
    // DELIVERER only sees their own orders: for anything else, 404.
    if (!o || (user && user.role !== 'ADMIN' && o.createdById !== user.id)) {
      throw new NotFoundException('Pedido não encontrado');
    }
    return o;
  }

  async find(id: string, user: AuthenticatedUser) {
    return full(await this.load(id, user));
  }

  async updateDelivery(id: string, dto: UpdateDeliveryInput) {
    const o = await this.load(id);
    if (o.deliveryStatus === 'CANCELED') {
      throw new BadRequestException('Pedido cancelado não pode ser alterado');
    }
    if (dto.deliveryStatus === 'CANCELED' && o.paymentStatus === 'PAID') {
      throw new BadRequestException(
        'Pedido já pago: desfaça o pagamento (estorno manual) antes de cancelar',
      );
    }
    const updated = await this.prisma.order.update({
      where: { id },
      data: { deliveryStatus: dto.deliveryStatus },
      include: fullInclude,
    });
    return full(updated);
  }

  async updatePayment(id: string, dto: UpdatePaymentInput) {
    const o = await this.load(id);
    if (o.deliveryStatus === 'CANCELED') {
      throw new BadRequestException('Pedido cancelado não pode mudar o pagamento');
    }
    const paid = dto.paymentStatus === 'PAID';
    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        paymentStatus: dto.paymentStatus,
        // Keeps the original paidAt if it was already paid.
        paidAt: paid ? (o.paidAt ?? new Date()) : null,
      },
      include: fullInclude,
    });
    return full(updated);
  }
}
