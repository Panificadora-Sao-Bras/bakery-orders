import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Customer, Prisma } from '@prisma/client';
import type { CreateCustomerInput, CustomerStatement, UpdateCustomerInput } from '@orders/shared';
import { loadOpenOrders, toOpenOrder } from '../payments/open-orders';
import { paymentInclude, toPayment } from '../payments/payments.mapper';
import { PrismaService } from '../../prisma/prisma.service';

const toPublic = (c: Customer) => ({
  id: c.id,
  name: c.name,
  document: c.document,
  phone: c.phone,
  address: c.address,
  notes: c.notes,
  active: c.active,
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
});

const handleError = (e: unknown) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('Já existe um cliente com esse documento');
  }
  throw e;
};

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: string | undefined, includeInactive: boolean) {
    const term = q?.trim();
    const digits = term?.replace(/\D/g, '');
    const where: Prisma.CustomerWhereInput = {
      ...(includeInactive ? {} : { active: true }),
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: 'insensitive' } },
              { phone: { contains: term, mode: 'insensitive' } },
              ...(digits ? [{ document: { contains: digits } }] : []),
            ],
          }
        : {}),
    };
    const customers = await this.prisma.customer.findMany({ where, orderBy: { name: 'asc' } });
    return customers.map(toPublic);
  }

  async find(id: string, activeOnly: boolean) {
    const c = await this.prisma.customer.findUnique({ where: { id } });
    if (!c || (activeOnly && !c.active)) throw new NotFoundException('Cliente não encontrado');
    return toPublic(c);
  }

  async create(dto: CreateCustomerInput) {
    try {
      const c = await this.prisma.customer.create({
        data: {
          name: dto.name,
          document: dto.document ?? null,
          phone: dto.phone ?? null,
          address: dto.address ?? null,
          notes: dto.notes ?? null,
        },
      });
      return toPublic(c);
    } catch (e) {
      return handleError(e);
    }
  }

  async update(id: string, dto: UpdateCustomerInput) {
    await this.find(id, false);
    try {
      const c = await this.prisma.customer.update({ where: { id }, data: dto });
      return toPublic(c);
    } catch (e) {
      return handleError(e);
    }
  }

  /** Open balance, open orders (oldest first) and the latest 50 payments of a customer. */
  async statement(id: string): Promise<CustomerStatement> {
    const customer = await this.find(id, false);
    const open = await loadOpenOrders(this.prisma, [id]);
    const payments = await this.prisma.payment.findMany({
      where: { customerId: id },
      orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }],
      take: 50,
      include: paymentInclude,
    });
    return {
      customer,
      balanceCents: open.reduce((s, o) => s + o.remainingCents, 0),
      overdueCents: open.filter((o) => o.overdue).reduce((s, o) => s + o.remainingCents, 0),
      openOrders: open.map(toOpenOrder),
      payments: payments.map(toPayment),
    };
  }
}
