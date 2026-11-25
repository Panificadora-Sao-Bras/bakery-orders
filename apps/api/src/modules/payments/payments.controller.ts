import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { CreatePaymentDto, PaymentFiltersDto } from './dto/payments.dto';
import { AuditService } from '../audit/audit.service';
import { PaymentsService } from './payments.service';

@Roles('ADMIN')
@Controller('payments')
export class PaymentsController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  async create(@Body() dto: CreatePaymentDto, @CurrentUser() u: AuthenticatedUser) {
    const p = await this.payments.create(dto, u);
    await this.audit.log({
      user: u,
      action: 'payment.create',
      entity: 'payment',
      entityId: p.id,
      details: { customerId: dto.customerId, amountCents: dto.amountCents },
    });
    return p;
  }

  @Get()
  list(@Query() filters: PaymentFiltersDto) {
    return this.payments.list(filters);
  }

  @Post(':id/void')
  @HttpCode(200)
  async void(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    const p = await this.payments.void(id, u);
    await this.audit.log({ user: u, action: 'payment.void', entity: 'payment', entityId: id });
    return p;
  }
}
