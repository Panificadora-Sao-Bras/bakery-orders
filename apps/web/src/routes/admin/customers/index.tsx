import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Banknote, Eye, Plus, Users } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { LinkTr, Table, Td, Th, Thead } from '@/components/ui/table';
import { useCustomers, type CustomerStatus } from '@/features/customers/queries';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { useDebounced } from '@/lib/use-debounced';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/customers/')({ component: CustomersPage });

function CustomersPage() {
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const [status, setStatus] = useState<CustomerStatus>('active');
  const [paying, setPaying] = useState<{ id: string; name: string } | null>(null);
  const term = useDebounced(search);
  const { data, isPending, error } = useCustomers(term, status);
  const { sort, toggle, resetKey } = useSort<'name' | 'phone' | 'active'>({
    key: 'name',
    dir: 'asc',
  });
  const sorted = useSorted(data, sort, {
    name: (c) => c.name,
    phone: (c) => c.phone,
    active: (c) => c.active,
  });
  const { items, pagination } = usePaged(sorted, 15, `${term}|${status}|${resetKey}`);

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
          <SearchInput
            className="min-w-60"
            placeholder="Buscar por nome, telefone, endereço ou observação"
            value={search}
            onChange={setSearch}
          />
          <div className="w-44">
            <Select
              aria-label="Situação"
              value={status}
              onChange={(e) => setStatus(e.target.value as CustomerStatus)}
            >
              <option value="active">Situação: ativos</option>
              <option value="inactive">Situação: inativos</option>
              <option value="all">Situação: todos</option>
            </Select>
          </div>
          <ClearFilters
            active={!!search || status !== 'active'}
            onClear={() => {
              setSearch('');
              setStatus('active');
            }}
          />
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
            title={
              term || status !== 'active'
                ? 'Nenhum cliente encontrado'
                : 'Nenhum cliente cadastrado'
            }
            description={
              term || status !== 'active'
                ? 'Tente outro termo de busca ou limpe os filtros.'
                : 'Cadastre o primeiro cliente para começar a registrar pedidos.'
            }
            action={
              !term &&
              status === 'active' && (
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
                  <LinkTr
                    key={c.id}
                    onOpen={() =>
                      void navigate({ to: '/admin/customers/$id', params: { id: c.id } })
                    }
                  >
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
                  </LinkTr>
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
