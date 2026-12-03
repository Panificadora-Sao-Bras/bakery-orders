import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { ChevronRight, ClipboardList, Plus } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { DeliveryBadge, PaymentBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SearchInput } from '@/components/shared/filters';
import { Skeleton } from '@/components/ui/skeleton';
import { useDebounced } from '@/lib/use-debounced';
import { useOrders } from '@/features/orders/queries';
import { addDays, brl, dateBR, todayISO, plural, bags } from '@/lib/format';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/deliverer/')({ component: MyOrders });

const PERIODS = [
  { id: 'hoje', label: 'Hoje' },
  { id: '7d', label: '7 dias' },
  { id: 'todos', label: 'Todos' },
] as const;

function MyOrders() {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]['id']>('hoje');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const today = todayISO();
  const { data, isPending, error } = useOrders({
    from: period === 'hoje' ? today : period === '7d' ? addDays(today, -6) : undefined,
    to: period === 'todos' ? undefined : today,
    q: q.trim() || undefined,
    page,
    pageSize: 15,
  });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Meus pedidos</h1>
        <p className="text-muted-foreground text-sm">Pedidos que você registrou.</p>
      </div>

      <div className="bg-muted flex rounded-lg p-1" role="tablist">
        {PERIODS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={period === p.id}
            onClick={() => {
              setPeriod(p.id);
              setPage(1);
            }}
            className={cn(
              'h-8 flex-1 rounded-md text-sm font-medium transition-colors',
              period === p.id ? 'bg-card shadow-sm' : 'text-muted-foreground',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <SearchInput
        className="[&_input]:h-10"
        placeholder="Buscar por cliente, produto ou data"
        value={search}
        onChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
      />

      {data && data.items.length > 0 && (
        <Card className="bg-primary text-primary-foreground flex items-center justify-between border-0 p-4">
          <div>
            <p className="text-xs text-white/70">{plural(data.activeCount, 'pedido', 'pedidos')}</p>
            <p className="text-2xl font-semibold tabular-nums">{brl(data.sumCents)}</p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link to="/deliverer/new">
              <Plus /> Novo
            </Link>
          </Button>
        </Card>
      )}

      {isPending && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && data.items.length === 0 && (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Nenhum pedido por aqui"
            description={
              q.trim()
                ? 'Nenhum pedido encontrado para essa busca.'
                : 'Quando você registrar uma entrega, ela aparece nesta lista.'
            }
            action={
              q.trim() ? undefined : (
                <Button asChild>
                  <Link to="/deliverer/new">
                    <Plus /> Registrar pedido
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      )}
      <ul className="flex flex-col gap-3">
        {data?.items.map((p) => (
          <li key={p.id}>
            <Link to="/deliverer/orders/$id" params={{ id: p.id }}>
              <Card className="hover:bg-accent/40 flex items-center gap-3 p-4 transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.customer.name}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {dateBR(p.deliveryDate)} · {bags(p.quantity)}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <DeliveryBadge status={p.deliveryStatus} />
                    <PaymentBadge status={p.paymentStatus} />
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{brl(p.totalCents)}</p>
                </div>
                <ChevronRight className="text-muted-foreground size-4" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      {data && data.total > data.pageSize && (
        <Card>
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            onPage={setPage}
          />
        </Card>
      )}
    </div>
  );
}
