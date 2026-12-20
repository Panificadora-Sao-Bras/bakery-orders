import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Eye, Package, Plus } from 'lucide-react';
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
import { useProducts } from '@/features/products/queries';
import { matchesSearch } from '@orders/shared';
import { brl } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/products/')({ component: ProductsPage });

function ProductsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'all'>('active');
  const { data: all, isPending, error } = useProducts(status !== 'active');
  const data = all?.filter(
    (p) =>
      (status === 'all' || p.active === (status === 'active')) &&
      matchesSearch(search, [p.name, p.description, p.unit]),
  );
  const filtered = status !== 'active' || !!search;
  const { sort, toggle, resetKey } = useSort<'name' | 'unit' | 'price' | 'active'>(
    { key: 'name', dir: 'asc' },
    ['price'],
  );
  const sorted = useSorted(data, sort, {
    name: (p) => p.name,
    unit: (p) => p.unit,
    price: (p) => p.currentPriceCents,
    active: (p) => p.active,
  });
  const { items, pagination } = usePaged(sorted, 15, `${search}|${status}|${resetKey}`);

  return (
    <>
      <PageHeader
        title="Produtos"
        description="Catálogo e preço atual. Cada alteração de preço fica registrada no histórico."
        actions={
          <Button asChild>
            <Link to="/admin/products/new">
              <Plus /> Novo produto
            </Link>
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <SearchInput
            className="min-w-60"
            placeholder="Buscar por nome, descrição ou unidade"
            value={search}
            onChange={setSearch}
          />
          <div className="w-44">
            <Select
              aria-label="Situação"
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
            >
              <option value="active">Situação: ativos</option>
              <option value="inactive">Situação: inativos</option>
              <option value="all">Situação: todos</option>
            </Select>
          </div>
          <ClearFilters
            active={filtered}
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
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.length === 0 && (
          <EmptyState
            icon={Package}
            title="Nenhum produto encontrado"
            description={filtered ? 'Tente outro termo de busca ou limpe os filtros.' : undefined}
          />
        )}
        {data && data.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Produto" sortKey="name" sort={sort} onSort={toggle} />
                  <SortHeader
                    label="Unidade"
                    sortKey="unit"
                    sort={sort}
                    onSort={toggle}
                    className="hidden sm:table-cell"
                  />
                  <SortHeader
                    label="Preço atual"
                    sortKey="price"
                    sort={sort}
                    onSort={toggle}
                    align="right"
                    className="text-right"
                  />
                  <SortHeader label="Situação" sortKey="active" sort={sort} onSort={toggle} />
                  <Th className="w-28" />
                </tr>
              </Thead>
              <tbody>
                {items.map((p) => (
                  <LinkTr
                    key={p.id}
                    className={p.active ? undefined : 'text-muted-foreground'}
                    onOpen={() =>
                      void navigate({ to: '/admin/products/$id', params: { id: p.id } })
                    }
                  >
                    <Td>
                      <p className="font-medium">{p.name}</p>
                      {p.description && (
                        <p className="text-muted-foreground max-w-sm truncate text-xs">
                          {p.description}
                        </p>
                      )}
                    </Td>
                    <Td className="text-muted-foreground hidden sm:table-cell">{p.unit}</Td>
                    <Td className="text-right font-medium tabular-nums">
                      {brl(p.currentPriceCents)}
                    </Td>
                    <Td>
                      <ActiveBadge active={p.active} />
                    </Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/admin/products/$id" params={{ id: p.id }}>
                          <Eye /> Detalhes
                        </Link>
                      </Button>
                    </Td>
                  </LinkTr>
                ))}
              </tbody>
            </Table>
            <Pagination {...pagination} />
          </>
        )}
      </Card>
    </>
  );
}
