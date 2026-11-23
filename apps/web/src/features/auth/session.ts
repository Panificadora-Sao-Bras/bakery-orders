import { useSyncExternalStore } from 'react';
import type { AuthenticatedUser } from '@orders/shared';

// TODO: migrate to an httpOnly cookie (localStorage for now, project decision).
const KEY = 'bakery.session';

export interface Session {
  accessToken: string;
  user: AuthenticatedUser;
}

let cache: Session | null | undefined;
const listeners = new Set<() => void>();

function readStoredSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function getSession(): Session | null {
  if (cache === undefined) cache = readStoredSession();
  return cache;
}

export function setSession(session: Session | null) {
  cache = session;
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    // storage unavailable: keep it in memory only
  }
  listeners.forEach((l) => l());
}

export function useSession() {
  return useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, getSession);
}
