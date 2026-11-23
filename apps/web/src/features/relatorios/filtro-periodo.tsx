import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { ClientesMultiSelect } from '@/features/clientes/clientes-multi-select';
import { addDias, hojeISO, inicioDoMes } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { FiltroPeriodo } from './queries';

type Preset = 'mes' | '7d' | '30d' | 'mes-anterior' | 'custom';

const PRESETS: { id: Exclude<Preset, 'custom'>; label: string }[] = [
  { id: 'mes', label: 'Este mês' },
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'mes-anterior', label: 'Mês anterior' },
];

function intervalo(p: Exclude<Preset, 'custom'>) {
  const hoje = hojeISO();
  switch (p) {
    case 'mes':
      return { de: inicioDoMes(hoje), ate: hoje };
    case '7d':
      return { de: addDias(hoje, -6), ate: hoje };
    case '30d':
      return { de: addDias(hoje, -29), ate: hoje };
    case 'mes-anterior': {
      const fimAnterior = addDias(inicioDoMes(hoje), -1);
      return { de: inicioDoMes(fimAnterior), ate: fimAnterior };
    }
  }
}

export const filtroInicial = (): FiltroPeriodo => ({ ...intervalo('mes'), clienteIds: [] });

export function FiltroPeriodoBar({
  value,
  onChange,
}: {
  value: FiltroPeriodo;
  onChange: (f: FiltroPeriodo) => void;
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
              onChange({ ...value, ...intervalo(p.id) });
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
        <Input
          aria-label="De"
          type="date"
          className="w-[9.5rem]"
          value={value.de}
          max={value.ate}
          onChange={(e) => {
            if (!e.target.value) return;
            setPreset('custom');
            onChange({ ...value, de: e.target.value });
          }}
        />
        <span className="text-muted-foreground text-sm">até</span>
        <Input
          aria-label="Até"
          type="date"
          className="w-[9.5rem]"
          value={value.ate}
          min={value.de}
          onChange={(e) => {
            if (!e.target.value) return;
            setPreset('custom');
            onChange({ ...value, ate: e.target.value });
          }}
        />
      </div>
      <ClientesMultiSelect
        value={value.clienteIds}
        onChange={(clienteIds) => onChange({ ...value, clienteIds })}
      />
    </div>
  );
}
