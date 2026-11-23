import { X } from 'lucide-react';
import type { PaymentMethod, DeliveryStatus, PaymentStatus } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { CustomerSelect } from '@/features/customers/customer-select';
import { useCustomer } from '@/features/customers/queries';
import { DELIVERY_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/labels';
import type { ListFilters } from './queries';

export function OrderFiltersBar({
  filters,
  onChange,
}: {
  filters: ListFilters;
  onChange: (f: ListFilters) => void;
}) {
  const customer = useCustomer(filters.customerId ?? '');
  const set = (p: Partial<ListFilters>) => onChange({ ...filters, ...p, page: 1 });
  const active = !!(
    filters.customerId ||
    filters.deliveryStatus ||
    filters.paymentStatus ||
    filters.paymentMethod ||
    filters.from ||
    filters.to
  );

  return (
    <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
      <CustomerSelect
        placeholder="Todos os clientes"
        clearable
        value={filters.customerId ? (customer.data ?? null) : null}
        onChange={(c) => set({ customerId: c?.id })}
      />
      <Select
        aria-label="Situação da entrega"
        value={filters.deliveryStatus ?? ''}
        onChange={(e) =>
          set({ deliveryStatus: (e.target.value || undefined) as DeliveryStatus | undefined })
        }
      >
        <option value="">Entrega: todas</option>
        {Object.entries(DELIVERY_STATUS_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Situação do pagamento"
        value={filters.paymentStatus ?? ''}
        onChange={(e) =>
          set({ paymentStatus: (e.target.value || undefined) as PaymentStatus | undefined })
        }
      >
        <option value="">Pagamento: todos</option>
        {Object.entries(PAYMENT_STATUS_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Forma de pagamento"
        value={filters.paymentMethod ?? ''}
        onChange={(e) =>
          set({ paymentMethod: (e.target.value || undefined) as PaymentMethod | undefined })
        }
      >
        <option value="">Forma: todas</option>
        {Object.entries(PAYMENT_METHOD_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      <div className="flex items-center gap-2 sm:col-span-2">
        <Input
          aria-label="Entrega de"
          type="date"
          value={filters.from ?? ''}
          onChange={(e) => set({ from: e.target.value || undefined })}
        />
        <span className="text-muted-foreground text-sm">até</span>
        <Input
          aria-label="Entrega até"
          type="date"
          value={filters.to ?? ''}
          onChange={(e) => set({ to: e.target.value || undefined })}
        />
      </div>
      {active && (
        <div className="flex items-center sm:col-span-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange({ page: 1, pageSize: filters.pageSize })}
          >
            <X /> Limpar filtros
          </Button>
        </div>
      )}
    </div>
  );
}
