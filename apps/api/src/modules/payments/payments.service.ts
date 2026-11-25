import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AuthenticatedUser,
  CreatePaymentInput,
  Payment,
  PaymentFilters,
} from '@orders/shared';
import { toDate } from '../../common/dates';
import { PrismaService } from '../../prisma/prisma.service';
import { LEDGER_TX_OPTIONS, registerPayment, voidPayment } from './ledger';
import { paymentInclude, toPayment } from './payments.mapper';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async load(id: string): Promise<Payment> {
    const p = await this.prisma.payment.findUnique({ where: { id }, include: paymentInclude });
    if (!p) throw new NotFoundException('Pagamento não encontrado');
    return toPayment(p);
  }

  async create(dto: CreatePaymentInput, user: AuthenticatedUser): Promise<Payment> {
    const id = await this.prisma.$transaction(
      (tx) =>
        registerPayment(tx, {
          customerId: dto.customerId,
          amountCents: dto.amountCents,
          paidOn: dto.paidOn,
          method: dto.method,
          notes: dto.notes,
          orderIds: dto.orderIds,
          createdById: user.id,
        }),
      LEDGER_TX_OPTIONS,
    );
    return this.load(id);
  }

  async list(f: PaymentFilters): Promise<Payment[]> {
    const where: Prisma.PaymentWhereInput = {
      ...(f.customerId ? { customerId: f.customerId } : {}),
      ...(f.from || f.to
        ? {
            paidOn: {
              ...(f.from ? { gte: toDate(f.from) } : {}),
              ...(f.to ? { lte: toDate(f.to) } : {}),
            },
          }
        : {}),
    };
    const payments = await this.prisma.payment.findMany({
      where,
      orderBy: [{ paidOn: 'desc' }, { createdAt: 'desc' }],
      take: 500,
      include: paymentInclude,
    });
    return payments.map(toPayment);
  }

  async void(id: string, user: AuthenticatedUser): Promise<Payment> {
    await this.prisma.$transaction((tx) => voidPayment(tx, id, user.id), LEDGER_TX_OPTIONS);
    return this.load(id);
  }
}
