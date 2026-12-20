import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import { AuditService } from '../audit/audit.service';
import { ChangeSalaryDto, CreateEmployeeDto, UpdateEmployeeDto } from './dto/employees.dto';
import { EmployeesService } from './employees.service';

@Roles('ADMIN')
@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employees: EmployeesService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list(@Query('inactive') inactive?: string) {
    return this.employees.list(inactive === 'true');
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string) {
    return this.employees.find(id);
  }

  @Get(':id/salary-history')
  salaryHistory(@Param('id', ParseUUIDPipe) id: string) {
    return this.employees.salaryHistory(id);
  }

  @Post()
  async create(@Body() dto: CreateEmployeeDto, @CurrentUser() requester: AuthenticatedUser) {
    const e = await this.employees.create(dto, requester.id);
    void this.audit.log({
      user: requester,
      action: 'employee.create',
      entity: 'employee',
      entityId: e.id,
    });
    return e;
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEmployeeDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const e = await this.employees.update(id, dto);
    const fields = Object.entries(dto)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k);
    void this.audit.log({
      user: requester,
      action: 'employee.update',
      entity: 'employee',
      entityId: id,
      details: { fields },
    });
    return e;
  }

  @Post(':id/salary-history')
  async changeSalary(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeSalaryDto,
    @CurrentUser() requester: AuthenticatedUser,
  ) {
    const e = await this.employees.changeSalary(id, dto, requester.id);
    void this.audit.log({
      user: requester,
      action: 'employee.change_salary',
      entity: 'employee',
      entityId: id,
    });
    return e;
  }
}
