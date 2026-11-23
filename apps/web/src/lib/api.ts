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

/** Baixa um arquivo autenticado (ex.: .xlsx) e dispara o download no navegador. */
export async function baixar(path: string, nomePadrao: string) {
  const sessao = getSessao();
  const res = await fetch(`/api${path}`, {
    headers: sessao ? { Authorization: `Bearer ${sessao.accessToken}` } : {},
  });
  if (!res.ok) {
    const corpo = await res.json().catch(() => null);
    throw new ApiError(res.status, mensagem(corpo, res.status));
  }
  const nome =
    /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? nomePadrao;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const qs = (params: Record<string, string | number | boolean | undefined | null>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
};
