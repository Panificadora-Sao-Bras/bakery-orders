import { useEffect, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ptBR } from 'date-fns/locale';
import { Calendar } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import { cn } from '@/lib/utils';

/** '2026-11-23' -> Date at local midnight (no timezone shifts). */
const parseISO = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const isoToText = (iso: string) => (iso ? iso.split('-').reverse().join('/') : '');

/** 'dd/mm/aaaa' -> ISO, or null when incomplete/invalid (e.g. 31/02). */
function textToISO(text: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  if (date.getMonth() !== Number(mo) - 1 || date.getDate() !== Number(d)) return null;
  return `${y}-${mo}-${d}`;
}

function mask(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

export interface DatePickerProps {
  /** ISO date (YYYY-MM-DD) or ''. */
  value: string;
  /** Receives an ISO date, or '' when the field is cleared. */
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  id?: string;
  className?: string;
  'aria-label'?: string;
  invalid?: boolean;
}

/** Brazilian date field: dd/mm/aaaa typing + calendar in Portuguese. */
export function DatePicker({
  value,
  onChange,
  min,
  max,
  id,
  className,
  invalid,
  ...rest
}: DatePickerProps) {
  const [text, setText] = useState(isoToText(value));
  const [open, setOpen] = useState(false);
  useEffect(() => setText(isoToText(value)), [value]);

  const inRange = (iso: string) => (!min || iso >= min) && (!max || iso <= max);

  function handleText(raw: string) {
    const masked = mask(raw);
    setText(masked);
    if (masked === '') return onChange('');
    const iso = textToISO(masked);
    if (iso && inRange(iso)) onChange(iso);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <div
          className={cn(
            'bg-card border-input focus-within:ring-ring/40 focus-within:border-ring flex h-10 w-full min-w-0 items-center rounded-lg border focus-within:ring-2',
            invalid && 'border-destructive',
            className,
          )}
        >
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            placeholder="dd/mm/aaaa"
            aria-label={rest['aria-label']}
            aria-invalid={invalid || undefined}
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
            value={text}
            onChange={(e) => handleText(e.target.value)}
            onBlur={() => setText(isoToText(value))}
          />
          <Popover.Trigger asChild>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground grid h-full w-10 shrink-0 place-items-center"
              aria-label="Abrir calendário"
            >
              <Calendar className="size-4" />
            </button>
          </Popover.Trigger>
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="bg-card z-[60] rounded-xl border p-3 shadow-lg"
        >
          <DayPicker
            mode="single"
            locale={ptBR}
            weekStartsOn={0}
            selected={value ? parseISO(value) : undefined}
            defaultMonth={value ? parseISO(value) : undefined}
            onSelect={(d) => {
              if (!d) return;
              onChange(toISO(d));
              setOpen(false);
            }}
            disabled={[
              ...(min ? [{ before: parseISO(min) }] : []),
              ...(max ? [{ after: parseISO(max) }] : []),
            ]}
            classNames={{
              root: 'text-sm',
              months: 'relative',
              month_caption: 'flex h-9 items-center justify-center font-medium capitalize',
              nav: 'absolute inset-x-0 top-0 flex h-9 items-center justify-between',
              button_previous:
                'hover:bg-accent grid size-8 place-items-center rounded-md [&_svg]:size-4',
              button_next:
                'hover:bg-accent grid size-8 place-items-center rounded-md [&_svg]:size-4',
              weekday: 'text-muted-foreground size-9 text-xs font-medium capitalize',
              day: 'size-9 p-0',
              day_button: 'hover:bg-accent size-9 rounded-md',
              selected:
                '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary',
              today: 'font-semibold text-primary',
              outside: 'text-muted-foreground/50',
              disabled: 'opacity-30 [&>button]:pointer-events-none',
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
