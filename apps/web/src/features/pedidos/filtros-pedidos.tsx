import { X } from 'lucide-react';
import type { FormaPagamento, StatusEntrega, StatusPagamento } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { ClienteSelect } from '@/features/clientes/cliente-select';
import { useCliente } from '@/features/clientes/queries';
import { ENTREGA_LABEL, FORMA_LABEL, PAGAMENTO_LABEL } from '@/lib/labels';
import type { FiltrosLista } from './queries';

export function FiltrosPedidosBar({
  filtros,
  onChange,
}: {
  filtros: FiltrosLista;
  onChange: (f: FiltrosLista) => void;
}) {
  const cliente = useCliente(filtros.clienteId ?? '');
  const set = (p: Partial<FiltrosLista>) => onChange({ ...filtros, ...p, page: 1 });
  const ativo = !!(
    filtros.clienteId ||
    filtros.statusEntrega ||
    filtros.statusPagamento ||
    filtros.formaPagamento ||
    filtros.de ||
    filtros.ate
  );

  return (
    <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
      <ClienteSelect
        placeholder="Todos os clientes"
        limpavel
        value={filtros.clienteId ? (cliente.data ?? null) : null}
        onChange={(c) => set({ clienteId: c?.id })}
      />
      <Select
        aria-label="Situação da entrega"
        value={filtros.statusEntrega ?? ''}
        onChange={(e) =>
          set({ statusEntrega: (e.target.value || undefined) as StatusEntrega | undefined })
        }
      >
        <option value="">Entrega: todas</option>
        {Object.entries(ENTREGA_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Situação do pagamento"
        value={filtros.statusPagamento ?? ''}
        onChange={(e) =>
          set({ statusPagamento: (e.target.value || undefined) as StatusPagamento | undefined })
        }
      >
        <option value="">Pagamento: todos</option>
        {Object.entries(PAGAMENTO_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Forma de pagamento"
        value={filtros.formaPagamento ?? ''}
        onChange={(e) =>
          set({ formaPagamento: (e.target.value || undefined) as FormaPagamento | undefined })
        }
      >
        <option value="">Forma: todas</option>
        {Object.entries(FORMA_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <div className="flex items-center gap-2 sm:col-span-2">
        <Input
          aria-label="Entrega de"
          type="date"
          value={filtros.de ?? ''}
          onChange={(e) => set({ de: e.target.value || undefined })}
        />
        <span className="text-muted-foreground text-sm">até</span>
        <Input
          aria-label="Entrega até"
          type="date"
          value={filtros.ate ?? ''}
          onChange={(e) => set({ ate: e.target.value || undefined })}
        />
      </div>
      {ativo && (
        <div className="flex items-center sm:col-span-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ page: 1, pageSize: filtros.pageSize })}
          >
            <X /> Limpar filtros
          </Button>
        </div>
      )}
    </div>
  );
}
