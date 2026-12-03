import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AuthenticatedUser,
  CreateOpeningBalanceInput,
  CreateOrderInput,
  OrderFilters,
  ReceivedMethod,
  UpdateDeliveryInput,
  UpdatePaymentInput,
} from '@orders/shared';
import { lineCents } from '@orders/shared';
import { fromDate, toDate, todayMaceio } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { LEDGER_TX_OPTIONS, registerPayment, voidPayment } from '../payments/ledger';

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
  paidAt: o.paidAt ? o.paidAt.toISOString() : null,
  totalCents: o.totalCents,
  paidCents: o.paidCents,
  type: o.type,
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
    subtotalCents: lineCents(i.quantity, i.unitPriceCents),
  })),
});

/** A search word that is a date: 21/04/2026, 21/04/26, 04/2026 (whole month) or 2026-04-21. */
function dateTerm(w: string): Prisma.OrderWhereInput | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(w);
  const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(w);
  const month = /^(\d{1,2})[/.-](\d{4})$/.exec(w);
  const valid = (y: number, m: number, d: number) => {
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  };
  const pad = (n: number) => String(n).padStart(2, '0');
  let ymd: [number, number, number] | null = null;
  if (iso) ymd = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (br) {
    const y = br[3].length === 2 ? 2000 + Number(br[3]) : Number(br[3]);
    ymd = [y, Number(br[2]), Number(br[1])];
  }
  if (ymd && valid(...ymd)) {
    return { deliveryDate: toDate(`${ymd[0]}-${pad(ymd[1])}-${pad(ymd[2])}`) };
  }
  if (month && Number(month[1]) >= 1 && Number(month[1]) <= 12) {
    const y = Number(month[2]);
    const m = Number(month[1]);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      deliveryDate: {
        gte: toDate(`${y}-${pad(m)}-01`),
        lte: toDate(`${y}-${pad(m)}-${pad(last)}`),
      },
    };
  }
  return null;
}

/** Every word typed must match: a date, or the customer, who registered it, notes or a product. */
function searchWhere(q: string, byDayMonth: Map<string, string[]>): Prisma.OrderWhereInput[] {
  return q
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const date = dateTerm(w);
      if (date) return date;
      const ids = byDayMonth.get(w);
      if (ids && dayMonth(w)) return { id: { in: ids } };
      const like = { contains: w, mode: 'insensitive' as const };
      return {
        OR: [
          // A bare 1-2 digit number is also a day of the month ("24" = every 24th).
          ...(ids ? [{ id: { in: ids } }] : []),
          { customer: { name: like } },
          { customer: { address: like } },
          { createdBy: { name: like } },
          { notes: like },
          { items: { some: { product: { name: like } } } },
        ],
      };
    });
}

/** "24/05" (any year): the day and month of the delivery date. */
const dayMonth = (w: string) => {
  const m = /^(\d{1,2})[/.-](\d{1,2})$/.exec(w);
  return m && Number(m[1]) >= 1 && Number(m[1]) <= 31 && Number(m[2]) >= 1 && Number(m[2]) <= 12
    ? { day: Number(m[1]), month: Number(m[2]) }
    : null;
};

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
    const totalCents = items.reduce((s, i) => s + lineCents(i.quantity, i.unitPriceCents), 0);

    try {
      const order = await this.prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            ...(dto.id ? { id: dto.id } : {}),
            customerId: dto.customerId,
            createdById: user.id,
            deliveryDate: toDate(dto.deliveryDate),
            paymentMethod: dto.paymentMethod,
            deliveryStatus: dto.delivered ? 'DELIVERED' : 'PENDING',
            totalCents,
            notes: dto.notes ?? null,
            items: { create: items },
          },
        });
        // Paid on the spot (cash/pix/card): an automatic payment of the full total settles it.
        if (dto.paid) {
          await registerPayment(tx, {
            customerId: dto.customerId,
            amountCents: totalCents,
            paidOn: todayMaceio(),
            method: dto.paymentMethod as ReceivedMethod,
            orderIds: [created.id],
            createdById: user.id,
          });
        }
        return tx.order.findUniqueOrThrow({ where: { id: created.id }, include: fullInclude });
      }, LEDGER_TX_OPTIONS);
      return full(order);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Pedido já registrado');
      }
      throw e;
    }
  }

  async list(f: OrderFilters, user: AuthenticatedUser) {
    // Prisma cannot compare only the day and month of a date, so those words go through SQL.
    const byDayMonth = new Map<string, string[]>();
    for (const w of f.q?.split(/\s+/) ?? []) {
      const dm = dayMonth(w) ?? (/^\d{1,2}$/.test(w) ? { day: Number(w), month: null } : null);
      if (!dm || dm.day < 1 || dm.day > 31) continue;
      const rows = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM orders
        WHERE EXTRACT(DAY FROM delivery_date) = ${dm.day}
          AND (${dm.month}::int IS NULL OR EXTRACT(MONTH FROM delivery_date) = ${dm.month}::int)`;
      byDayMonth.set(
        w,
        rows.map((r) => r.id),
      );
    }
    const where: Prisma.OrderWhereInput = {
      ...(user.role === 'ADMIN' ? {} : { createdById: user.id }),
      ...(f.q ? { AND: searchWhere(f.q, byDayMonth) } : {}),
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
      ...(f.minTotalCents !== undefined || f.maxTotalCents !== undefined
        ? {
            totalCents: {
              ...(f.minTotalCents !== undefined ? { gte: f.minTotalCents } : {}),
              ...(f.maxTotalCents !== undefined ? { lte: f.maxTotalCents } : {}),
            },
          }
        : {}),
    };
    const dir = f.sortDir;
    // Ties fall back to the newest delivery so the order is stable between pages.
    const newest: Prisma.OrderOrderByWithRelationInput[] = [
      { deliveryDate: 'desc' },
      { createdAt: 'desc' },
    ];
    const orderBy: Prisma.OrderOrderByWithRelationInput[] = {
      date: [{ deliveryDate: dir }, { createdAt: dir }],
      customer: [{ customer: { name: dir } }, ...newest],
      items: [{ items: { _count: dir } }, ...newest], // not used: "items" sorts by quantity below
      method: [{ paymentMethod: dir }, ...newest],
      delivery: [{ deliveryStatus: dir }, ...newest],
      payment: [{ paymentStatus: dir }, ...newest],
      total: [{ totalCents: dir }, ...newest],
    }[f.sortBy];

    const [total, sum] = await this.prisma.$transaction([
      this.prisma.order.count({ where }),
      this.prisma.order.aggregate({
        where: { AND: [where, { type: 'REGULAR', deliveryStatus: { not: 'CANCELED' } }] },
        _sum: { totalCents: true },
        _count: true,
      }),
    ]);

    // Sum of the item quantities per order (Prisma cannot ORDER BY a relation sum).
    const quantities = async (itemWhere: Prisma.OrderItemWhereInput) => {
      const rows = await this.prisma.orderItem.groupBy({
        by: ['orderId'],
        where: itemWhere,
        _sum: { quantity: true },
        orderBy: { orderId: 'asc' },
      });
      return new Map(rows.map((r) => [r.orderId, r._sum?.quantity ?? 0]));
    };

    let pageIds: string[];
    let qtyById: Map<string, number>;
    if (f.sortBy === 'items') {
      // Quantity sort: rank every matching order by its total quantity, then cut the page.
      const ids = await this.prisma.order.findMany({
        where,
        select: { id: true },
        orderBy: newest,
      });
      qtyById = await quantities({ order: where });
      const sign = dir === 'asc' ? 1 : -1;
      // Array.sort is stable: ties keep the "newest first" order from the query.
      const ranked = ids
        .map((o) => o.id)
        .sort((a, b) => sign * ((qtyById.get(a) ?? 0) - (qtyById.get(b) ?? 0)));
      pageIds = ranked.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);
    } else {
      const ids = await this.prisma.order.findMany({
        where,
        orderBy,
        select: { id: true },
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
      });
      pageIds = ids.map((o) => o.id);
      qtyById = await quantities({ orderId: { in: pageIds } });
    }

    const found = await this.prisma.order.findMany({
      where: { id: { in: pageIds } },
      include: { ...summaryInclude, _count: { select: { items: true } } },
    });
    const byId = new Map(found.map((o) => [o.id, o]));
    const orders = pageIds.map((id) => byId.get(id)).filter((o) => o !== undefined);
    return {
      items: orders.map((o) => ({
        ...base(o),
        itemCount: o._count.items,
        quantity: qtyById.get(o.id) ?? 0,
      })),
      total,
      sumCents: sum._sum.totalCents ?? 0,
      activeCount: sum._count,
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
    if (dto.deliveryStatus === 'CANCELED' && o.paidCents > 0) {
      throw new BadRequestException(
        'Este pedido já recebeu pagamento: estorne os pagamentos (extrato do cliente) antes de cancelar',
      );
    }
    const updated = await this.prisma.order.update({
      where: { id },
      data: { deliveryStatus: dto.deliveryStatus },
      include: fullInclude,
    });
    return full(updated);
  }

  /**
   * PAID: pays the remaining balance with a new payment. PENDING: only undoes payments that
   * belong exclusively to this order; shared payments must be voided from the customer statement.
   */
  async updatePayment(id: string, dto: UpdatePaymentInput, user: AuthenticatedUser) {
    const o = await this.load(id);
    if (o.deliveryStatus === 'CANCELED') {
      throw new BadRequestException('Pedido cancelado não pode mudar o pagamento');
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.paymentStatus === 'PAID') {
        const remaining = o.totalCents - o.paidCents;
        if (remaining <= 0) return; // already paid: idempotent
        const fallback: ReceivedMethod = o.paymentMethod === 'ON_CREDIT' ? 'CASH' : o.paymentMethod;
        await registerPayment(tx, {
          customerId: o.customerId,
          amountCents: remaining,
          paidOn: todayMaceio(),
          method: dto.method ?? fallback,
          orderIds: [id],
          createdById: user.id,
        });
        return;
      }

      // PENDING: undo payments exclusive to this order
      const allocations = await tx.paymentAllocation.findMany({
        where: { orderId: id, payment: { voidedAt: null } },
        include: { payment: { include: { allocations: true } } },
      });
      const shared = allocations.some((al) => al.payment.allocations.some((x) => x.orderId !== id));
      if (shared) {
        throw new BadRequestException(
          'Este pedido recebeu parte de um pagamento que também quita outros pedidos. Estorne o pagamento pelo extrato do cliente.',
        );
      }
      for (const al of allocations) await voidPayment(tx, al.paymentId, user.id);
    }, LEDGER_TX_OPTIONS);

    return full(await this.load(id));
  }

  /** Debt from before the system: total typed by the admin, no items, outside "invoiced". */
  async createOpeningBalance(dto: CreateOpeningBalanceInput, user: AuthenticatedUser) {
    const customer = await this.prisma.customer.findUnique({ where: { id: dto.customerId } });
    if (!customer) throw new BadRequestException('Cliente não encontrado');
    const order = await this.prisma.order.create({
      data: {
        type: 'OPENING_BALANCE',
        customerId: dto.customerId,
        createdById: user.id,
        deliveryDate: toDate(dto.referenceDate),
        deliveryStatus: 'DELIVERED',
        paymentMethod: 'ON_CREDIT',
        totalCents: dto.amountCents,
        notes: dto.notes ?? null,
      },
      include: fullInclude,
    });
    return full(order);
  }
}
