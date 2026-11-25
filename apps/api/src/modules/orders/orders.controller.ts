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
import { AuditService } from '../audit/audit.service';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  async create(@Body() dto: CreateOrderDto, @CurrentUser() u: AuthenticatedUser) {
    const o = await this.orders.create(dto, u);
    await this.audit.log({
      user: u,
      action: 'order.create',
      entity: 'order',
      entityId: o.id,
      details: { customerId: dto.customerId, totalCents: o.totalCents },
    });
    return o;
  }

  @Roles('ADMIN')
  @Post('opening-balance')
  async createOpeningBalance(
    @Body() dto: CreateOpeningBalanceDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const o = await this.orders.createOpeningBalance(dto, u);
    await this.audit.log({
      user: u,
      action: 'order.opening_balance',
      entity: 'order',
      entityId: o.id,
      details: { customerId: dto.customerId, amountCents: dto.amountCents },
    });
    return o;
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
  async updateDelivery(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliveryDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const o = await this.orders.updateDelivery(id, dto);
    await this.audit.log({
      user: u,
      action: 'order.delivery',
      entity: 'order',
      entityId: id,
      details: { deliveryStatus: dto.deliveryStatus },
    });
    return o;
  }

  @Roles('ADMIN')
  @Patch(':id/payment')
  async updatePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const o = await this.orders.updatePayment(id, dto, u);
    await this.audit.log({
      user: u,
      action: 'order.payment',
      entity: 'order',
      entityId: id,
      details: { paymentStatus: dto.paymentStatus },
    });
    return o;
  }
}
