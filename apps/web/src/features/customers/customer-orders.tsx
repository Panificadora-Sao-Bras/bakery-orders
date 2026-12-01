import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ClipboardList, X } from 'lucide-react';
import type { DeliveryStatus, PaymentStatus } from '@orders/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { MoneyInput } from '@/components/shared/money-input';
import { Pagination } from '@/components/shared/pagination';
import { DeliveryBadge, PaymentBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Field, Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { nextSort } from '@/lib/use-sort';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useOrders, type ListFilters } from '@/features/orders/queries';
import { brl, dateBR, plural } from '@/lib/format';
import { DELIVERY_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/labels';
import { useDebounced } from '@/lib/use-debounced';

const PAGE_SIZE = 15;

type Filters = Omit<ListFilters, 'customerId' | 'pageSize'>;
const INITIAL: Filters = { page: 1, sortBy: 'date', sortDir: 'desc' };

/** Orders of one customer: filters (date, value, status), sorting and 15 per page. */
export function CustomerOrders({ customerId }: { customerId: string }) {
  const [filters, setFilters] = useState<Filters>(INITIAL);
  // Typing amounts or dates should not fire a request per keystroke.
  const applied = useDebounced(filters, 350);
  const { data, isPending, isFetching, error } = useOrders({
    ...applied,
    customerId,
    pageSize: PAGE_SIZE,
  });

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const currentSort = { key: filters.sortBy ?? 'date', dir: filters.sortDir ?? 'desc' };
  const sortProps = {
    sort: currentSort,
    onSort: (key: NonNullable<Filters['sortBy']>) => {
      const next = nextSort(currentSort, key, ['date', 'items', 'total']);
      set({ sortBy: next.key, sortDir: next.dir });
    },
  };
  const dirty =
    filters.from ||
    filters.to ||
    filters.minTotalCents ||
    filters.maxTotalCents ||
    filters.paymentStatus ||
    filters.deliveryStatus ||
    filters.sortBy !== 'date' ||
    filters.sortDir !== 'desc';

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="text-primary size-4" /> Pedidos
        </CardTitle>
        <CardDescription>
          {data
            ? `${plural(data.total, 'pedido', 'pedidos')} · ${brl(data.sumCents)} em compras no filtro atual`
            : 'Histórico de pedidos do cliente.'}
        </CardDescription>
      </CardHeader>

      <div className="grid gap-3 border-y p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Entrega de">
          <DatePicker value={filters.from ?? ''} onChange={(v) => set({ from: v || undefined })} />
        </Field>
        <Field label="Entrega até">
          <DatePicker value={filters.to ?? ''} onChange={(v) => set({ to: v || undefined })} />
        </Field>
        <Field label="Valor a partir de">
          <MoneyInput
            value={filters.minTotalCents ?? 0}
            onChange={(v) => set({ minTotalCents: v || undefined })}
          />
        </Field>
        <Field label="Valor até">
          <MoneyInput
            value={filters.maxTotalCents ?? 0}
            onChange={(v) => set({ maxTotalCents: v || undefined })}
          />
        </Field>
        <Field label="Pagamento">
          <Select
            value={filters.paymentStatus ?? ''}
            onChange={(e) =>
              set({ paymentStatus: (e.target.value || undefined) as PaymentStatus | undefined })
            }
          >
            <option value="">Todos</option>
            {Object.entries(PAYMENT_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Entrega">
          <Select
            value={filters.deliveryStatus ?? ''}
            onChange={(e) =>
              set({ deliveryStatus: (e.target.value || undefined) as DeliveryStatus | undefined })
            }
          >
            <option value="">Todas</option>
            {Object.entries(DELIVERY_STATUS_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end">
          {dirty && (
            <Button variant="ghost" size="sm" onClick={() => setFilters(INITIAL)}>
              <X /> Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {isPending && (
        <div className="flex flex-col gap-2 p-4">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      )}
      {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
      {data && data.items.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title="Nenhum pedido encontrado"
          description="Ajuste os filtros para ver outros pedidos."
        />
      )}
      {data && data.items.length > 0 && (
        <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <Table>
            <Thead>
              <tr>
                <SortHeader label="Entrega" sortKey="date" {...sortProps} />
                <SortHeader
                  label="Itens"
                  sortKey="items"
                  className="hidden sm:table-cell"
                  {...sortProps}
                />
                <SortHeader label="Situação" sortKey="delivery" {...sortProps} />
                <SortHeader label="Pagamento" sortKey="payment" {...sortProps} />
                <SortHeader
                  label="Total"
                  sortKey="total"
                  align="right"
                  className="text-right"
                  {...sortProps}
                />
                <Th className="w-20" />
              </tr>
            </Thead>
            <tbody>
              {data.items.map((o) => (
                <Tr key={o.id} className="hover:bg-muted/40">
                  <Td className="whitespace-nowrap tabular-nums">{dateBR(o.deliveryDate)}</Td>
                  <Td className="text-muted-foreground hidden sm:table-cell">
                    {o.type === 'OPENING_BALANCE' ? '—' : plural(o.itemCount, 'item', 'itens')}
                  </Td>
                  <Td>
                    {o.type === 'OPENING_BALANCE' ? (
                      <Badge variant="info">Saldo anterior</Badge>
                    ) : (
                      <DeliveryBadge status={o.deliveryStatus} />
                    )}
                  </Td>
                  <Td>
                    <PaymentBadge status={o.paymentStatus} />
                  </Td>
                  <Td className="text-right font-medium tabular-nums">
                    {brl(o.totalCents)}
                    {o.paidCents > 0 && o.paidCents < o.totalCents && (
                      <span className="text-muted-foreground block text-xs font-normal">
                        pago {brl(o.paidCents)}
                      </span>
                    )}
                  </Td>
                  <Td className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/admin/orders/$id" params={{ id: o.id }}>
                        Abrir
                      </Link>
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={(page) => setFilters((f) => ({ ...f, page }))}
          />
        </div>
      )}
    </Card>
  );
}
