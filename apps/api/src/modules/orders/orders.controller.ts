import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import {
  CreateOpeningBalanceDto,
  CreateOrderDto,
  OrderFiltersDto,
  UpdateDeliveryDto,
  UpdatePaymentDto,
} from './dto/orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(@Body() dto: CreateOrderDto, @CurrentUser() u: AuthenticatedUser) {
    return this.orders.create(dto, u);
  }

  @Roles('ADMIN')
  @Post('opening-balance')
  createOpeningBalance(@Body() dto: CreateOpeningBalanceDto, @CurrentUser() u: AuthenticatedUser) {
    return this.orders.createOpeningBalance(dto, u);
  }

  @Get()
  list(@Query() filters: OrderFiltersDto, @CurrentUser() u: AuthenticatedUser) {
    return this.orders.list(filters, u);
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    return this.orders.find(id, u);
  }

  @Roles('ADMIN')
  @Patch(':id/delivery')
  updateDelivery(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDeliveryDto) {
    return this.orders.updateDelivery(id, dto);
  }

  @Roles('ADMIN')
  @Patch(':id/payment')
  updatePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return this.orders.updatePayment(id, dto, u);
  }
}
