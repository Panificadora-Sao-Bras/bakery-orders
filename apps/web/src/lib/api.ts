import { getSession, setSession } from '@/features/auth/session';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function extractMessage(responseBody: unknown, status: number): string {
  if (responseBody && typeof responseBody === 'object') {
    const c = responseBody as { message?: unknown; errors?: { message?: string }[] };
    if (typeof c.message === 'string' && c.message !== 'Validation failed') return c.message;
    if (c.errors?.[0]?.message) return c.errors[0].message;
  }
  return `Erro ${status}`;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getSession();
  const headers = new Headers(init.headers);
  // FormData (uploads) sets its own multipart boundary.
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json');
  if (session) headers.set('Authorization', `Bearer ${session.accessToken}`);

  const res = await fetch(`/api${path}`, { ...init, headers });
  const responseBody = await res.json().catch(() => null);

  if (!res.ok) {
    // Expired/revoked session (does not apply to a login attempt).
    if (res.status === 401 && session) {
      setSession(null);
      window.location.assign('/login');
    }
    throw new ApiError(res.status, extractMessage(responseBody, res.status));
  }
  return responseBody as T;
}

/** Downloads an authenticated file (e.g. .xlsx) and triggers the browser download. */
export async function downloadFile(path: string, defaultName: string) {
  const session = getSession();
  const res = await fetch(`/api${path}`, {
    headers: session ? { Authorization: `Bearer ${session.accessToken}` } : {},
  });
  if (!res.ok) {
    const responseBody = await res.json().catch(() => null);
    throw new ApiError(res.status, extractMessage(responseBody, res.status));
  }
  const name =
    /filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? defaultName;
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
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
