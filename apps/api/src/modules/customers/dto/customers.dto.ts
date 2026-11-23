import { createZodDto } from 'nestjs-zod';
import { createCustomerSchema, updateCustomerSchema } from '@orders/shared';

export class CreateCustomerDto extends createZodDto(createCustomerSchema) {}
export class UpdateCustomerDto extends createZodDto(updateCustomerSchema) {}
