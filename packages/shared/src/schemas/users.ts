import { z } from 'zod';
import { RoleEnum } from '../enums';
import { LIMITS } from './limits';

const name = z.string().trim().min(2, 'Nome muito curto').max(LIMITS.personName);
const login = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Mínimo 3 caracteres')
  .max(LIMITS.login)
  .regex(/^[a-z0-9._-]+$/, 'Use letras minúsculas, números, ponto, hífen ou underline');
const password = z
  .string()
  .min(LIMITS.passwordMin, `Mínimo ${LIMITS.passwordMin} caracteres`)
  .max(LIMITS.password);

export const createUserSchema = z.object({
  name,
  login,
  password,
  role: RoleEnum.default('DELIVERER'),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

// Users are never deleted: deactivate with `active = false`.
export const updateUserSchema = z
  .object({
    name: name.optional(),
    role: RoleEnum.optional(),
    active: z.boolean().optional(),
    password: password.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Informe ao menos um campo');
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const userSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  login: z.string(),
  role: RoleEnum,
  active: z.boolean(),
  /** Main admin (seed): role and active status can never be changed. */
  protected: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type User = z.infer<typeof userSchema>;
