import { z } from 'zod';
import { cents, optionalText } from './common';
import { LIMITS } from './limits';

const name = z.string().trim().min(2, 'Nome muito curto').max(LIMITS.productName);
const unit = z.string().trim().toUpperCase().min(1).max(10);
const priceCents = z
  .number()
  .int('Informe o preço em centavos')
  .positive('Preço deve ser maior que zero');

const costCents = z.number().int().nonnegative('Custo não pode ser negativo');

export const createProductSchema = z.object({
  name,
  description: optionalText(LIMITS.productDescription),
  unit: unit.default('UN'),
  priceCents,
  costCents: costCents.optional(),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

// The price does NOT change here: use changePriceSchema (creates history).
// Cost has no history (Estoque screen): it's just updated in place.
export const updateProductSchema = z
  .object({
    name: name.optional(),
    description: optionalText(LIMITS.productDescription),
    unit: unit.optional(),
    active: z.boolean().optional(),
    costCents: costCents.nullish(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Informe ao menos um campo');
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const changePriceSchema = z.object({ priceCents });
export type ChangePriceInput = z.infer<typeof changePriceSchema>;

export const productSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  unit: z.string(),
  currentPriceCents: cents,
  costCents: cents.nullable(),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Product = z.infer<typeof productSchema>;

export const productPriceSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  priceCents: cents,
  effectiveFrom: z.string(),
  changedBy: z.object({ id: z.string().uuid(), name: z.string() }),
});
export type ProductPrice = z.infer<typeof productPriceSchema>;
