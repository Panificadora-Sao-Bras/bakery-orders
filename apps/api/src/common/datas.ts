/** Hoje (YYYY-MM-DD) no fuso do negócio, America/Maceio. */
export function hojeMaceio(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Maceio',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** 'YYYY-MM-DD' -> Date UTC meia-noite (coluna @db.Date). */
export const paraData = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Date (@db.Date) -> 'YYYY-MM-DD'. */
export const deData = (d: Date) => d.toISOString().slice(0, 10);

/** Lista todos os dias de [de, ate] inclusive. */
export function diasEntre(de: string, ate: string): string[] {
  const dias: string[] = [];
  for (let d = paraData(de); deData(d) <= ate; d = new Date(d.getTime() + 86400000)) {
    dias.push(deData(d));
  }
  return dias;
}
