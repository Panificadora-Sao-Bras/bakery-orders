import { useSyncExternalStore } from 'react';
import type { UsuarioAutenticado } from '@pedidos/shared';

// TODO: migrar para cookie httpOnly (por ora localStorage, decisão do projeto).
const KEY = 'pedidos.sessao';

export interface Sessao {
  accessToken: string;
  usuario: UsuarioAutenticado;
}

let cache: Sessao | null | undefined;
const listeners = new Set<() => void>();

function ler(): Sessao | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Sessao) : null;
  } catch {
    return null;
  }
}

export function getSessao(): Sessao | null {
  if (cache === undefined) cache = ler();
  return cache;
}

export function setSessao(sessao: Sessao | null) {
  cache = sessao;
  try {
    if (sessao) localStorage.setItem(KEY, JSON.stringify(sessao));
    else localStorage.removeItem(KEY);
  } catch {
    // storage indisponível: mantém só em memória
  }
  listeners.forEach((l) => l());
}

export function useSessao() {
  return useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, getSessao);
}
