import { DatePicker } from '@/components/ui/date-picker';
import { useState } from 'react';
import { FiltersToggle } from '@/components/shared/filters';
import { CustomersMultiSelect } from '@/features/customers/customers-multi-select';
import { addDays, dateBR, plural, todayISO, startOfMonth } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PeriodFilter } from './queries';

/** Shortcuts that map to a fixed date range. */
type RangePreset = 'mes' | '7d' | '30d' | 'mes-anterior';
type Preset = 'tudo' | RangePreset | 'custom';

export const PRESETS: { id: RangePreset; label: string }[] = [
  { id: 'mes', label: 'Este mês' },
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'mes-anterior', label: 'Mês anterior' },
];

export function range(p: RangePreset) {
  const today = todayISO();
  switch (p) {
    case 'mes':
      return { from: startOfMonth(today), to: today };
    case '7d':
      return { from: addDays(today, -6), to: today };
    case '30d':
      return { from: addDays(today, -29), to: today };
    case 'mes-anterior': {
      const previousEnd = addDays(startOfMonth(today), -1);
      return { from: startOfMonth(previousEnd), to: previousEnd };
    }
  }
}

/** Starts on "Este mês". "Tudo" stays one click away (its start comes from the server). */
export const initialFilter = (): PeriodFilter => ({ ...range('mes'), customerIds: [], all: false });

// "Tudo" first, then the usual shortcuts.
const OPTIONS: { id: Exclude<Preset, 'custom'>; label: string }[] = [
  { id: 'tudo', label: 'Tudo' },
  ...PRESETS,
];

export function PeriodFilterBar({
  value,
  onChange,
  effectiveFrom,
}: {
  value: PeriodFilter;
  onChange: (f: PeriodFilter) => void;
  /** Start the server actually used (matters for "Tudo", whose start is not typed). */
  effectiveFrom?: string;
}) {
  const [preset, setPreset] = useState<Preset>('mes');
  const [open, setOpen] = useState(false);

  const presetLabel = OPTIONS.find((o) => o.id === preset)?.label;
  const summary =
    preset === 'custom'
      ? `${dateBR(value.from)} a ${dateBR(value.to)}`
      : (presetLabel ?? `${dateBR(value.from)} a ${dateBR(value.to)}`);
  const dirty = preset !== 'mes' || value.customerIds.length > 0;

  return (
    <div className="bg-card rounded-xl border p-3">
      <div className="flex flex-wrap items-center gap-3">
        <FiltersToggle open={open} onToggle={() => setOpen((o) => !o)} active={dirty} />
        {!open && (
          <span className="text-muted-foreground text-sm">
            {summary}
            {value.customerIds.length > 0 &&
              ` · ${plural(value.customerIds.length, 'cliente', 'clientes')}`}
          </span>
        )}
      </div>

      {open && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="bg-muted flex min-w-0 max-w-full overflow-x-auto rounded-lg p-1">
            {OPTIONS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setPreset(p.id);
                  onChange(
                    p.id === 'tudo'
                      ? { ...value, to: todayISO(), all: true }
                      : { ...value, ...range(p.id), all: false },
                  );
                }}
                className={cn(
                  'h-7 rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors',
                  preset === p.id ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DatePicker
              aria-label="De"
              className="w-36 sm:w-[10.5rem]"
              value={value.all && effectiveFrom ? effectiveFrom : value.from}
              max={value.to}
              onChange={(v) => {
                if (!v) return;
                setPreset('custom');
                onChange({ ...value, from: v, all: false });
              }}
            />
            <span className="text-muted-foreground text-sm">até</span>
            <DatePicker
              aria-label="Até"
              className="w-36 sm:w-[10.5rem]"
              value={value.to}
              min={value.from}
              onChange={(v) => {
                if (!v) return;
                setPreset('custom');
                onChange({ ...value, to: v, all: value.all });
              }}
            />
          </div>
          <CustomersMultiSelect
            value={value.customerIds}
            onChange={(customerIds) => onChange({ ...value, customerIds })}
          />
        </div>
      )}
    </div>
  );
}
