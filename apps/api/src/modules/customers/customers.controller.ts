import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { UpdateCustomerDto, CreateCustomerDto } from './dto/customers.dto';
import { CustomersService } from './customers.service';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(
    @Query('q') q: string | undefined,
    @Query('inactive') inactive: string | undefined,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    // DELIVERER only sees active customers.
    return this.customers.list(q, u.role === 'ADMIN' && inactive === 'true');
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    return this.customers.find(id, u.role !== 'ADMIN');
  }

  @Roles('ADMIN')
  @Get(':id/statement')
  statement(@Param('id', ParseUUIDPipe) id: string) {
    return this.customers.statement(id);
  }

  @Roles('ADMIN')
  @Get(':id/insights')
  insights(@Param('id', ParseUUIDPipe) id: string) {
    return this.customers.insights(id);
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() dto: CreateCustomerDto) {
    return this.customers.create(dto);
  }

  @Roles('ADMIN')
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCustomerDto) {
    return this.customers.update(id, dto);
  }
}
