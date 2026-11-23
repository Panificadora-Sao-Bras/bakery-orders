import type { LoginInput, LoginResposta } from '@pedidos/shared';
import { api } from '@/lib/api';

export const login = (dados: LoginInput) =>
  api<LoginResposta>('/auth/login', { method: 'POST', body: JSON.stringify(dados) });
