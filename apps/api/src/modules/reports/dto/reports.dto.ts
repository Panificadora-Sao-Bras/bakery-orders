import { createZodDto } from 'nestjs-zod';
import {
  customerReportFiltersSchema,
  receivablesFiltersSchema,
  reportFiltersSchema,
} from '@orders/shared';

export class ReportFiltersDto extends createZodDto(reportFiltersSchema) {}
export class ReceivablesFiltersDto extends createZodDto(receivablesFiltersSchema) {}
export class CustomerReportFiltersDto extends createZodDto(customerReportFiltersSchema) {}
