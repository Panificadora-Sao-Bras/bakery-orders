import { createZodDto } from 'nestjs-zod';
import {
  createAccountCategorySchema,
  createCompanyAccountSchema,
  updateAccountCategorySchema,
  updateCompanyAccountSchema,
} from '@orders/shared';

export class CreateAccountCategoryDto extends createZodDto(createAccountCategorySchema) {}
export class UpdateAccountCategoryDto extends createZodDto(updateAccountCategorySchema) {}
export class CreateCompanyAccountDto extends createZodDto(createCompanyAccountSchema) {}
export class UpdateCompanyAccountDto extends createZodDto(updateCompanyAccountSchema) {}
