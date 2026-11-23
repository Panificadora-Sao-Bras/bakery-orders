import { createZodDto } from 'nestjs-zod';
import { receivablesFiltersSchema, reportFiltersSchema } from '@orders/shared';

export class ReportFiltersDto extends createZodDto(reportFiltersSchema) {}
export class ReceivablesFiltersDto extends createZodDto(receivablesFiltersSchema) {}
