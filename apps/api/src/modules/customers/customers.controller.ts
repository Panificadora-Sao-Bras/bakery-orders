import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { UpdateCustomerDto, CreateCustomerDto } from './dto/customers.dto';
import { AuditService } from '../audit/audit.service';
import { CustomersService } from './customers.service';

@Controller('customers')
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list(
    @Query('q') q: string | undefined,
    @Query('inactive') inactive: string | undefined,
    @Query('status') status: string | undefined,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    // DELIVERER only sees active customers. `inactive=true` (legacy) means "all".
    if (u.role !== 'ADMIN') return this.customers.list(q, 'active');
    const s = status === 'inactive' || status === 'all' || status === 'active' ? status : undefined;
    return this.customers.list(q, s ?? (inactive === 'true' ? 'all' : 'active'));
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
  async create(@Body() dto: CreateCustomerDto, @CurrentUser() u: AuthenticatedUser) {
    const c = await this.customers.create(dto);
    void this.audit.log({
      user: u,
      action: 'customer.create',
      entity: 'customer',
      entityId: c.id,
    });
    return c;
  }

  @Roles('ADMIN')
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCustomerDto,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const c = await this.customers.update(id, dto);
    // Field NAMES only, never the values.
    const fields = Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);
    void this.audit.log({
      user: u,
      action: 'customer.update',
      entity: 'customer',
      entityId: id,
      details: { fields },
    });
    return c;
  }

  /** LGPD: downloads everything the system holds about this customer (JSON). */
  @Roles('ADMIN')
  @Get(':id/personal-data')
  async personalData(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() u: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const data = await this.customers.personalData(id);
    void this.audit.log({ user: u, action: 'customer.export', entity: 'customer', entityId: id });
    res.set({
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="dados-do-cliente-${id.slice(0, 8)}.json"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return new StreamableFile(Buffer.from(JSON.stringify(data, null, 2), 'utf-8'));
  }

  /** LGPD: irreversibly removes what identifies the customer, keeping the financial records. */
  @Roles('ADMIN')
  @Post(':id/anonymize')
  @HttpCode(200)
  async anonymize(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() u: AuthenticatedUser) {
    const c = await this.customers.anonymize(id);
    void this.audit.log({
      user: u,
      action: 'customer.anonymize',
      entity: 'customer',
      entityId: id,
    });
    return c;
  }
}
