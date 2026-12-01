import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Banknote, Eye, Plus, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useCustomers } from '@/features/customers/queries';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { LIMITS } from '@orders/shared';
import { useDebounced } from '@/lib/use-debounced';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/customers/')({ component: CustomersPage });

function CustomersPage() {
  const [search, setSearch] = useState('');
  const [inactive, setInactive] = useState(false);
  const [paying, setPaying] = useState<{ id: string; name: string } | null>(null);
  const term = useDebounced(search);
  const { data, isPending, error } = useCustomers(term, inactive);
  const { sort, toggle, resetKey } = useSort<'name' | 'phone' | 'active'>({
    key: 'name',
    dir: 'asc',
  });
  const sorted = useSorted(data, sort, {
    name: (c) => c.name,
    phone: (c) => c.phone,
    active: (c) => c.active,
  });
  const { items, pagination } = usePaged(sorted, 15, `${term}|${inactive}|${resetKey}`);

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Quem recebe as entregas da empresa."
        actions={
          <Button asChild>
            <Link to="/admin/customers/new">
              <Plus /> Novo cliente
            </Link>
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <div className="relative min-w-60 flex-1">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              className="pl-9"
              maxLength={LIMITS.search}
              placeholder="Buscar por nome ou telefone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-primary size-4"
              checked={inactive}
              onChange={(e) => setInactive(e.target.checked)}
            />
            Mostrar inativos
          </label>
        </div>
        {isPending && (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.length === 0 && (
          <EmptyState
            icon={Users}
            title={term ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
            description={
              term
                ? 'Tente outro termo de busca.'
                : 'Cadastre o primeiro cliente para começar a registrar pedidos.'
            }
            action={
              !term && (
                <Button asChild>
                  <Link to="/admin/customers/new">
                    <Plus /> Novo cliente
                  </Link>
                </Button>
              )
            }
          />
        )}
        {data && data.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Cliente" sortKey="name" sort={sort} onSort={toggle} />
                  <SortHeader
                    label="Telefone"
                    sortKey="phone"
                    sort={sort}
                    onSort={toggle}
                    className="hidden sm:table-cell"
                  />
                  <SortHeader label="Situação" sortKey="active" sort={sort} onSort={toggle} />
                  <Th className="w-24" />
                </tr>
              </Thead>
              <tbody>
                {items.map((c) => (
                  <Tr key={c.id}>
                    <Td>
                      <p className="font-medium">{c.name}</p>
                      {c.address && (
                        <p className="text-muted-foreground max-w-xs truncate text-xs">
                          {c.address}
                        </p>
                      )}
                    </Td>
                    <Td className="text-muted-foreground hidden sm:table-cell">{c.phone ?? '—'}</Td>
                    <Td>
                      <ActiveBadge active={c.active} />
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setPaying({ id: c.id, name: c.name })}
                        >
                          <Banknote /> Novo pagamento
                        </Button>
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/admin/customers/$id" params={{ id: c.id }}>
                            <Eye /> Detalhes
                          </Link>
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination {...pagination} />
          </>
        )}
      </Card>
      <PaymentDialog
        open={paying !== null}
        onClose={() => setPaying(null)}
        customerId={paying?.id ?? ''}
        customerName={paying?.name}
      />
    </>
  );
}
