import type { LoginInput, LoginResponse } from '@orders/shared';
import { api } from '@/lib/api';

export const login = (input: LoginInput) =>
  api<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(input) });
