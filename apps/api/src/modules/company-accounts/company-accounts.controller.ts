import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { AuditService } from '../audit/audit.service';
import { CompanyAccountsService } from './company-accounts.service';
import {
  CreateAccountCategoryDto,
  CreateCompanyAccountDto,
  UpdateAccountCategoryDto,
  UpdateCompanyAccountDto,
} from './dto/company-accounts.dto';

@Roles('ADMIN')
@Controller('company-accounts')
export class CompanyAccountsController {
  constructor(
    private readonly accounts: CompanyAccountsService,
    private readonly audit: AuditService,
  ) {}

  @Get('categories')
  listCategories(@Query('inactive') inactive?: string) {
    return this.accounts.listCategories(inactive === 'true');
  }

  @Post('categories')
  async createCategory(
    @Body() dto: CreateAccountCategoryDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const c = await this.accounts.createCategory(dto);
    void this.audit.log({
      user: requester,
      action: 'account_category.create',
      entity: 'account_category',
      entityId: c.id,
    });
    return c;
  }

  @Patch('categories/:id')
  async updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountCategoryDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const c = await this.accounts.updateCategory(id, dto);
    void this.audit.log({
      user: requester,
      action: 'account_category.update',
      entity: 'account_category',
      entityId: id,
    });
    return c;
  }

  @Get('summary')
  summary() {
    return this.accounts.summary();
  }

  @Get()
  list(@Query('settled') settled?: string) {
    return this.accounts.list(settled === undefined ? undefined : settled === 'true');
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string) {
    return this.accounts.find(id);
  }

  @Post()
  async create(@Body() dto: CreateCompanyAccountDto, @CurrentUser() requester: AuthenticatedUser) {
    const a = await this.accounts.create(dto, requester.id);
    void this.audit.log({
      user: requester,
      action: 'company_account.create',
      entity: 'company_account',
      entityId: a.id,
      details: { amountCents: dto.amountCents },
    });
    return a;
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyAccountDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const a = await this.accounts.update(id, dto);
    const fields = Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);
    void this.audit.log({
      user: requester,
      action: 'company_account.update',
      entity: 'company_account',
      entityId: id,
      details: { fields },
    });
    return a;
  }
}
