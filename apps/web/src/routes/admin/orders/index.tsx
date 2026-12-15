import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { ClipboardList, Plus } from 'lucide-react';
import { z } from 'zod';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { DeliveryBadge, PaymentMethodBadge, PaymentBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { LinkTr, Table, Td, Th, Thead } from '@/components/ui/table';
import { OrderFiltersBar } from '@/features/orders/order-filters-bar';
import { useOrders, type ListFilters } from '@/features/orders/queries';
import { bags, brl, dateBR } from '@/lib/format';
import { nextSort } from '@/lib/use-sort';

const searchSchema = z.object({
  q: z.string().optional(),
  customerId: z.string().optional(),
  deliveryStatus: z.enum(['PENDING', 'DELIVERED', 'CANCELED']).optional(),
  paymentStatus: z.enum(['PENDING', 'PARTIAL', 'PAID']).optional(),
  paymentMethod: z.enum(['CASH', 'PIX', 'CARD', 'ON_CREDIT']).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  sortBy: z
    .enum(['date', 'customer', 'items', 'method', 'delivery', 'payment', 'total'])
    .optional(),
  sortDir: z.enum(['asc', 'desc']).optional(),
  page: z.number().optional(),
});

export const Route = createFileRoute('/admin/orders/')({
  validateSearch: searchSchema,
  component: OrdersPage,
});

function OrdersPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const filters: ListFilters = { ...search, page: search.page ?? 1, pageSize: 15 };
  const { data, isPending, isFetching, error } = useOrders(filters);
  const sort = { key: filters.sortBy ?? 'date', dir: filters.sortDir ?? 'desc' };
  const onSort = (key: NonNullable<ListFilters['sortBy']>) => {
    const next = nextSort(sort, key, ['date', 'items', 'total']);
    void navigate({
      search: (s: object) => ({ ...s, sortBy: next.key, sortDir: next.dir, page: 1 }) as never,
    });
  };

  return (
    <>
      <PageHeader
        title="Pedidos"
        description="Acompanhe entregas e pagamentos."
        actions={
          <Button asChild>
            <Link to="/admin/orders/new">
              <Plus /> Novo pedido
            </Link>
          </Button>
        }
      />
      <Card>
        <OrderFiltersBar
          filters={filters}
          onChange={(f) => void navigate({ search: { ...f, pageSize: undefined } as never })}
        />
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
            description="Ajuste os filtros ou registre um novo pedido."
          />
        )}
        {data && data.items.length > 0 && (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Data" sortKey="date" sort={sort} onSort={onSort} />
                  <SortHeader label="Cliente" sortKey="customer" sort={sort} onSort={onSort} />
                  <SortHeader
                    label="Forma"
                    sortKey="method"
                    sort={sort}
                    onSort={onSort}
                    className="hidden lg:table-cell"
                  />
                  <SortHeader label="Entrega" sortKey="delivery" sort={sort} onSort={onSort} />
                  <SortHeader label="Pagamento" sortKey="payment" sort={sort} onSort={onSort} />
                  <SortHeader
                    label="Quantidade"
                    sortKey="items"
                    sort={sort}
                    onSort={onSort}
                    align="right"
                    className="text-right"
                  />
                  <SortHeader
                    label="Total"
                    sortKey="total"
                    sort={sort}
                    onSort={onSort}
                    align="right"
                    className="text-right"
                  />
                  <Th className="w-20" />
                </tr>
              </Thead>
              <tbody>
                {data.items.map((p) => (
                  <LinkTr
                    key={p.id}
                    onOpen={() => void navigate({ to: '/admin/orders/$id', params: { id: p.id } })}
                  >
                    <Td className="whitespace-nowrap tabular-nums">{dateBR(p.deliveryDate)}</Td>
                    <Td>
                      <p className="font-medium">{p.customer.name}</p>
                      <p className="text-muted-foreground text-xs">por {p.createdBy.name}</p>
                    </Td>
                    <Td className="hidden lg:table-cell">
                      {p.type === 'REGULAR' && <PaymentMethodBadge method={p.paymentMethod} />}
                    </Td>
                    <Td>
                      {p.type === 'OPENING_BALANCE' ? (
                        <Badge variant="info">Saldo anterior</Badge>
                      ) : (
                        <DeliveryBadge status={p.deliveryStatus} />
                      )}
                    </Td>
                    <Td>
                      <PaymentBadge status={p.paymentStatus} />
                    </Td>
                    <Td className="whitespace-nowrap text-right tabular-nums">
                      {p.type === 'OPENING_BALANCE' ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        bags(p.quantity)
                      )}
                    </Td>
                    <Td className="text-right font-medium tabular-nums">
                      {brl(p.totalCents)}
                      {p.paidCents > 0 && p.paidCents < p.totalCents && (
                        <span className="text-muted-foreground block text-xs font-normal">
                          pago {brl(p.paidCents)}
                        </span>
                      )}
                    </Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/admin/orders/$id" params={{ id: p.id }}>
                          Abrir
                        </Link>
                      </Button>
                    </Td>
                  </LinkTr>
                ))}
              </tbody>
            </Table>
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPage={(page) => void navigate({ search: (s: object) => ({ ...s, page }) as never })}
            />
          </div>
        )}
      </Card>
    </>
  );
}
