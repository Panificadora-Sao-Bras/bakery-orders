import { Controller, Get, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../common/decorators';
import {
  CustomerReportFiltersDto,
  ReceivablesFiltersDto,
  ReportFiltersDto,
} from './dto/reports.dto';
import { ReportsService } from './reports.service';

@Roles('ADMIN')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  dashboard(@Query() filters: ReportFiltersDto) {
    return this.reports.dashboard(filters);
  }

  @Get('receivables')
  receivables(@Query() filters: ReceivablesFiltersDto) {
    return this.reports.receivables(filters);
  }

  @Get('customer-statement')
  customerStatement(@Query() filters: CustomerReportFiltersDto) {
    return this.reports.clientStatement(filters);
  }

  @Get('export')
  async export(
    @Query() filters: CustomerReportFiltersDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { filename, buffer } = await this.reports.exportCustomer(filters);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return new StreamableFile(buffer);
  }
}
