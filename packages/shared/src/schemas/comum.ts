import { z } from 'zod';

/** Data sem hora, 'YYYY-MM-DD' (fuso do negócio: America/Maceio). */
export const dataISO = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (use AAAA-MM-DD)')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Data inválida');

/** Texto opcional: '' vira null; undefined = "não informado/não alterar". */
export const textoOpcional = (max = 500) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullish();

/** Valores monetários SEMPRE em centavos (Int). */
export const centavos = z.number().int().nonnegative();
