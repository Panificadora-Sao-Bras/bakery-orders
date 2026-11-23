import { createZodDto } from 'nestjs-zod';
import { reportFiltersSchema } from '@orders/shared';

export class ReportFiltersDto extends createZodDto(reportFiltersSchema) {}
