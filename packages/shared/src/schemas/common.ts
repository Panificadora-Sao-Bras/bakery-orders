import { z } from 'zod';

/** Date without time, 'YYYY-MM-DD' (business timezone: America/Maceio). */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use AAAA-MM-DD)')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Data inválida');

/** Optional text: '' becomes null; undefined = "not provided / leave unchanged". */
export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullish();

/** Monetary values are ALWAYS integer cents. */
export const cents = z.number().int().nonnegative();
