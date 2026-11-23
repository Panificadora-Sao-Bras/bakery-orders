import { z } from 'zod';
import { optionalText } from './common';

const name = z.string().trim().min(2, 'Nome muito curto').max(160);

/** CPF or CNPJ: stores digits only. '' becomes null. */
const document = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v === '' || v.length === 11 || v.length === 14, 'CPF (11) ou CNPJ (14 dígitos)')
  .transform((v) => (v === '' ? null : v))
  .nullish();

export const createCustomerSchema = z.object({
  name,
  document,
  phone: optionalText(30),
  address: optionalText(300),
  notes: optionalText(500),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const updateCustomerSchema = z
  .object({
    name: name.optional(),
    document,
    phone: optionalText(30),
    address: optionalText(300),
    notes: optionalText(500),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Informe ao menos um campo');
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

export const customerSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  document: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Customer = z.infer<typeof customerSchema>;
