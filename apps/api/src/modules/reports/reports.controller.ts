import { Controller, Get, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedUser } from '@orders/shared';
import { CurrentUser, Roles } from '../../common/decorators';
import {
  CustomerReportFiltersDto,
  ReceivablesFiltersDto,
  ReportFiltersDto,
} from './dto/reports.dto';
import { AuditService } from '../audit/audit.service';
import { ReportsService } from './reports.service';

@Roles('ADMIN')
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly audit: AuditService,
  ) {}

  @Get('dashboard')
  dashboard(@Query() filters: ReportFiltersDto) {
    return this.reports.dashboard(filters);
  }

  @Get('receivables')
  receivables(@Query() filters: ReceivablesFiltersDto) {
    return this.reports.receivables(filters);
  }

  @Get('metrics')
  metrics(@Query() filters: ReportFiltersDto) {
    return this.reports.metrics(filters);
  }

  @Get('aging')
  aging(@Query() filters: ReceivablesFiltersDto) {
    return this.reports.receivableAging(filters);
  }

  @Get('customer-statement')
  customerStatement(@Query() filters: CustomerReportFiltersDto) {
    return this.reports.clientStatement(filters);
  }

  @Get('export')
  async export(
    @Query() filters: CustomerReportFiltersDto,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() u: AuthenticatedUser,
  ) {
    const { filename, buffer } = await this.reports.exportCustomer(filters);
    void this.audit.log({
      user: u,
      action: 'report.export',
      entity: 'customer',
      entityId: filters.customerId,
      details: { from: filters.from, to: filters.to },
    });
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return new StreamableFile(buffer);
  }
}
