import { Controller, Get, Query, Res, StreamableFile } from '@nestjs/common';
import type { Response } from 'express';
import { Roles } from '../../common/decorators';
import { ReceivablesFiltersDto, ReportFiltersDto } from './dto/reports.dto';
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

  @Get('export')
  async export(@Query() filters: ReportFiltersDto, @Res({ passthrough: true }) res: Response) {
    const { filename, buffer } = await this.reports.export(filters);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Access-Control-Expose-Headers': 'Content-Disposition',
    });
    return new StreamableFile(buffer);
  }
}
