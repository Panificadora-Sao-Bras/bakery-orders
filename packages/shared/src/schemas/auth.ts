import { z } from 'zod';
import { RoleEnum } from '../enums';
import { LIMITS } from './limits';

export const loginSchema = z.object({
  login: z.string().trim().min(1, 'Informe o login').max(LIMITS.login),
  password: z.string().min(1, 'Informe a senha').max(LIMITS.passwordLogin),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const authenticatedUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  login: z.string(),
  role: RoleEnum,
});
export type AuthenticatedUser = z.infer<typeof authenticatedUserSchema>;

export const loginResponseSchema = z.object({
  accessToken: z.string(),
  user: authenticatedUserSchema,
});
export type LoginResponse = z.infer<typeof loginResponseSchema>;
