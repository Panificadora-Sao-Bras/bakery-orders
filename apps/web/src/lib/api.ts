import { getSessao, setSessao } from '@/features/auth/session';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function mensagem(corpo: unknown, status: number): string {
  if (corpo && typeof corpo === 'object') {
    const c = corpo as { message?: unknown; errors?: { message?: string }[] };
    if (typeof c.message === 'string' && c.message !== 'Validation failed') return c.message;
    if (c.errors?.[0]?.message) return c.errors[0].message;
  }
  return `Erro ${status}`;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const sessao = getSessao();
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (sessao) headers.set('Authorization', `Bearer ${sessao.accessToken}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  const corpo = await res.json().catch(() => null);

  if (!res.ok) {
    // Sessão expirada/revogada (não vale para tentativa de login).
    if (res.status === 401 && sessao) {
      setSessao(null);
      window.location.assign('/login');
    }
    throw new ApiError(res.status, mensagem(corpo, res.status));
  }
  return corpo as T;
}
