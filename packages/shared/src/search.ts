/** Lowercase and strip accents, so "pao" finds "Pão" and "JOSE" finds "José". */
export const normalizeText = (s: string | null | undefined): string =>
  (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const digits = (s: string) => s.replace(/\D/g, '');

/**
 * Free-text search used by every list: ignores case and accents, and every word typed must be
 * found in at least one of the fields (so "maria centro" finds "Maria" living in "Centro").
 * Words made only of digits (3+) also match phones written with spaces, dashes or parentheses.
 */
export function matchesSearch(term: string, fields: (string | null | undefined)[]): boolean {
  const words = normalizeText(term).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const texts = fields.map(normalizeText);
  const numbers = fields.map((f) => digits(f ?? ''));
  return words.every(
    (w) =>
      texts.some((t) => t.includes(w)) ||
      (/^\d{3,}$/.test(w) && numbers.some((n) => n.includes(w))),
  );
}
