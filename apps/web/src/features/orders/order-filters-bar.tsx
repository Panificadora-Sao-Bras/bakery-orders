import { useEffect, useState } from 'react';
import type { PaymentMethod, DeliveryStatus, PaymentStatus } from '@orders/shared';
import { DatePicker } from '@/components/ui/date-picker';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Select } from '@/components/ui/input';
import { CustomerSelect } from '@/features/customers/customer-select';
import { useCustomer } from '@/features/customers/queries';
import { DELIVERY_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/use-debounced';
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
  // The text is applied after a pause in typing, not on every key.
  const [text, setText] = useState(filters.q ?? '');
  const typed = useDebounced(text);
  useEffect(() => {
    if (typed.trim() !== (filters.q ?? ''))
      onChange({ ...filters, q: typed.trim() || undefined, page: 1 });
    // Only a new typed value should trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);
  // The URL changed from outside (back button, clear): show it in the box.
  const [seenQ, setSeenQ] = useState(filters.q);
  if (seenQ !== filters.q) {
    setSeenQ(filters.q);
    // Skip our own debounced update, or typing would be overwritten with an older value.
    if ((filters.q ?? '') !== typed.trim()) setText(filters.q ?? '');
  }
  const active = !!(
    filters.q ||
    filters.customerId ||
    filters.deliveryStatus ||
    filters.paymentStatus ||
    filters.paymentMethod ||
    filters.from ||
    filters.to
  );

  return (
    <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
      <SearchInput
        className="sm:col-span-2 lg:col-span-4"
        placeholder="Buscar por cliente, endereço, quem registrou, observação, produto ou data (ex.: 21/04/2026)"
        value={text}
        onChange={setText}
      />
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
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <DatePicker
          aria-label="Entrega de"
          value={filters.from ?? ''}
          onChange={(v) => set({ from: v || undefined })}
        />
        <span className="text-muted-foreground text-sm">até</span>
        <DatePicker
          aria-label="Entrega até"
          value={filters.to ?? ''}
          onChange={(v) => set({ to: v || undefined })}
        />
      </div>
      <div className="flex items-center sm:col-span-2">
        <ClearFilters
          active={active}
          onClear={() => {
            setText('');
            onChange({ page: 1, pageSize: filters.pageSize });
          }}
        />
      </div>
    </div>
  );
}
