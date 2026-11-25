import { useSyncExternalStore } from 'react';

const KEY = 'bakery.show-help';
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('storage', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', cb);
  };
}

/**
 * Whether the plain-language explanations are shown. Hidden by default; the "Ajuda" button
 * turns them on for every card at once and the choice is remembered in this browser.
 */
export function useHelp() {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const toggle = () => {
    try {
      localStorage.setItem(KEY, on ? '0' : '1');
    } catch {
      /* private mode: the toggle just does not persist */
    }
    listeners.forEach((l) => l());
  };
  return { on, toggle };
}
