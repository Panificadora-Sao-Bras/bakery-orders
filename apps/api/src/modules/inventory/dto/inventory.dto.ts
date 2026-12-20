import { createZodDto } from 'nestjs-zod';
import { createProductionEntrySchema } from '@orders/shared';

export class CreateProductionEntryDto extends createZodDto(createProductionEntrySchema) {}
