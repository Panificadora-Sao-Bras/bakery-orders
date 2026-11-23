import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { CreatePaymentDto, PaymentFiltersDto } from './dto/payments.dto';
import { PaymentsService } from './payments.service';

@Roles('ADMIN')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  create(@Body() dto: CreatePaymentDto, @CurrentUser() u: AuthenticatedUser) {
    return this.payments.create(dto, u);
  }

  @Get()
  list(@Query() filters: PaymentFiltersDto) {
    return this.payments.list(filters);
  }

  @Post(':id/void')
  @HttpCode(200)
  void(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    return this.payments.void(id, u);
  }
}
