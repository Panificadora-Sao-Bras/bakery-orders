/** Today (YYYY-MM-DD) in the business timezone, America/Maceio. */
export function todayMaceio(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Maceio',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** 'YYYY-MM-DD' -> Date at UTC midnight (@db.Date column). */
export const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Date (@db.Date) -> 'YYYY-MM-DD'. */
export const fromDate = (d: Date) => d.toISOString().slice(0, 10);

/** Lists every day of [from, to], inclusive. */
export function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let d = toDate(from); fromDate(d) <= to; d = new Date(d.getTime() + 86400000)) {
    days.push(fromDate(d));
  }
  return days;
}
