import { createZodDto } from 'nestjs-zod';
import { changePriceSchema, createProductSchema, updateProductSchema } from '@orders/shared';

export class CreateProductDto extends createZodDto(createProductSchema) {}
export class UpdateProductDto extends createZodDto(updateProductSchema) {}
export class ChangePriceDto extends createZodDto(changePriceSchema) {}
