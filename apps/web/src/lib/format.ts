const TZ = 'America/Maceio';

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** '2026-11-23' -> '23/11/2026' (without going through Date: avoids timezone bugs). */
export const dateBR = (iso: string | null | undefined) => {
  if (!iso) return '—';
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};

export const dateTimeBR = (iso: string | null | undefined) =>
  iso
    ? new Date(iso).toLocaleString('pt-BR', {
        timeZone: TZ,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

/** Today's date (YYYY-MM-DD) in the America/Maceio timezone. */
export const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const startOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`;

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** 49.5 -> "49,5", 20 -> "20" (quantities come in halves). */
export const qty = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** "8 bolsas", "1 bolsa", "2,5 bolsas" (quantities come in halves). */
export const bags = (n: number) => `${qty(n)} ${n === 1 ? 'bolsa' : 'bolsas'}`;
