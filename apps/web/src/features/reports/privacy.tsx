import { useSyncExternalStore } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { brl } from '@/lib/format';

/**
 * "Hide values" toggle for the Painel (like banking apps). Kept in localStorage so it survives
 * reloads; shared by every component through a tiny external store (no provider needed).
 */
const KEY = 'orders.hideValues';
const listeners = new Set<() => void>();

const read = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};
let hidden = read();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function setHidden(next: boolean) {
  hidden = next;
  try {
    localStorage.setItem(KEY, next ? '1' : '0');
  } catch {
    // storage blocked: works only for this session
  }
  listeners.forEach((fn) => fn());
}

export const MASK = '••••';

export function useHideValues() {
  const isHidden = useSyncExternalStore(
    subscribe,
    () => hidden,
    () => true,
  );
  return {
    hidden: isHidden,
    toggle: () => setHidden(!hidden),
    /** Currency formatter that returns "R$ ••••" while values are hidden. */
    money: (cents: number) => (isHidden ? `R$ ${MASK}` : brl(cents)),
  };
}

export function HideValuesButton() {
  const { hidden: isHidden, toggle } = useHideValues();
  const label = isHidden ? 'Mostrar valores' : 'Ocultar valores';
  return (
    <Button type="button" variant="outline" size="icon" onClick={toggle} title={label}>
      {isHidden ? <EyeOff /> : <Eye />}
      <span className="sr-only">{label}</span>
    </Button>
  );
}
