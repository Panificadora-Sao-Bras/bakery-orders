import { DatePicker } from '@/components/ui/date-picker';
import { useState } from 'react';
import { CustomersMultiSelect } from '@/features/customers/customers-multi-select';
import { addDays, todayISO, startOfMonth } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PeriodFilter } from './queries';

type Preset = 'mes' | '7d' | '30d' | 'mes-anterior' | 'custom';

export const PRESETS: { id: Exclude<Preset, 'custom'>; label: string }[] = [
  { id: 'mes', label: 'Este mês' },
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'mes-anterior', label: 'Mês anterior' },
];

export function range(p: Exclude<Preset, 'custom'>) {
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

export const initialFilter = (): PeriodFilter => ({ ...range('mes'), customerIds: [] });

export function PeriodFilterBar({
  value,
  onChange,
}: {
  value: PeriodFilter;
  onChange: (f: PeriodFilter) => void;
}) {
  const [preset, setPreset] = useState<Preset>('mes');

  return (
    <div className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3">
      <div className="bg-muted flex rounded-lg p-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setPreset(p.id);
              onChange({ ...value, ...range(p.id) });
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
      <div className="flex items-center gap-2">
        <DatePicker
          aria-label="De"
          className="w-[10.5rem]"
          value={value.from}
          max={value.to}
          onChange={(v) => {
            if (!v) return;
            setPreset('custom');
            onChange({ ...value, from: v });
          }}
        />
        <span className="text-muted-foreground text-sm">até</span>
        <DatePicker
          aria-label="Até"
          className="w-[10.5rem]"
          value={value.to}
          min={value.from}
          onChange={(v) => {
            if (!v) return;
            setPreset('custom');
            onChange({ ...value, to: v });
          }}
        />
      </div>
      <CustomersMultiSelect
        value={value.customerIds}
        onChange={(customerIds) => onChange({ ...value, customerIds })}
      />
    </div>
  );
}
