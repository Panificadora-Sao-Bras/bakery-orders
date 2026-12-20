import { z } from 'zod';
import { AccountTypeEnum } from '../enums';
import { cents, isoDate } from './common';
import { LIMITS } from './limits';

const categoryName = z.string().trim().min(2, 'Nome muito curto').max(LIMITS.accountCategoryName);
const description = z
  .string()
  .trim()
  .min(2, 'Descrição muito curta')
  .max(LIMITS.accountDescription);
const amountCents = cents.positive('Valor deve ser maior que zero');

export const createAccountCategorySchema = z.object({
  name: categoryName,
  type: AccountTypeEnum,
});
export type CreateAccountCategoryInput = z.infer<typeof createAccountCategorySchema>;

// Categories are never deleted: deactivate with `active = false` so past accounts keep their label.
export const updateAccountCategorySchema = z
  .object({ name: categoryName.optional(), active: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Informe ao menos um campo');
export type UpdateAccountCategoryInput = z.infer<typeof updateAccountCategorySchema>;

export const accountCategorySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: AccountTypeEnum,
  active: z.boolean(),
});
export type AccountCategory = z.infer<typeof accountCategorySchema>;

export const createCompanyAccountSchema = z.object({
  categoryId: z.string().uuid(),
  description,
  amountCents,
  date: isoDate,
  dueDate: isoDate.nullish(),
});
export type CreateCompanyAccountInput = z.infer<typeof createCompanyAccountSchema>;

export const updateCompanyAccountSchema = z
  .object({
    categoryId: z.string().uuid().optional(),
    description: description.optional(),
    amountCents: amountCents.optional(),
    date: isoDate.optional(),
    dueDate: isoDate.nullish(),
    settled: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Informe ao menos um campo');
export type UpdateCompanyAccountInput = z.infer<typeof updateCompanyAccountSchema>;

export const companyAccountSchema = z.object({
  id: z.string().uuid(),
  category: accountCategorySchema,
  description: z.string(),
  amountCents: cents,
  date: isoDate,
  dueDate: isoDate.nullable(),
  settled: z.boolean(),
  createdBy: z.object({ id: z.string().uuid(), name: z.string() }),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CompanyAccount = z.infer<typeof companyAccountSchema>;

/** Current balance: sum of open (not settled) assets minus open liabilities. */
export const patrimonySummarySchema = z.object({
  assetsCents: cents,
  liabilitiesCents: cents,
  netCents: z.number().int(),
});
export type PatrimonySummary = z.infer<typeof patrimonySummarySchema>;
