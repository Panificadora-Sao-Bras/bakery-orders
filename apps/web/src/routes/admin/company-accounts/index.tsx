import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Eye, Landmark, Plus, Tag } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { LinkTr, Table, Td, Th, Thead } from '@/components/ui/table';
import { usePatrimonySummary, useCompanyAccounts } from '@/features/company-accounts/queries';
import { matchesSearch } from '@orders/shared';
import { brl, dateBR } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/company-accounts/')({
  component: CompanyAccountsPage,
});

function CompanyAccountsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'open' | 'settled' | 'all'>('open');
  const summary = usePatrimonySummary();
  const {
    data: all,
    isPending,
    error,
  } = useCompanyAccounts(status === 'all' ? undefined : status === 'settled');
  const data = all?.filter((a) => matchesSearch(search, [a.description, a.category.name]));
  const filtered = status !== 'open' || !!search;
  const { sort, toggle, resetKey } = useSort<'date' | 'category' | 'description' | 'amount'>(
    { key: 'date', dir: 'desc' },
    ['date', 'amount'],
  );
  const sorted = useSorted(data, sort, {
    date: (a) => a.date,
    category: (a) => a.category.name,
    description: (a) => a.description,
    amount: (a) => a.amountCents,
  });
  const { items, pagination } = usePaged(sorted, 15, `${search}|${status}|${resetKey}`);

  return (
    <>
      <PageHeader
        title="Patrimônio"
        description="O que a empresa tem (ativos) e deve (passivos), além da dívida de clientes."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/admin/company-accounts/categories">
                <Tag /> Categorias
              </Link>
            </Button>
            <Button asChild>
              <Link to="/admin/company-accounts/new">
                <Plus /> Novo lançamento
              </Link>
            </Button>
          </>
        }
      />
      {summary.data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-muted-foreground text-[13px]">Ativos em aberto</p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {brl(summary.data.assetsCents)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-muted-foreground text-[13px]">Passivos em aberto</p>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums">
              {brl(summary.data.liabilitiesCents)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-muted-foreground text-[13px]">Patrimônio líquido</p>
            <p
              className={
                summary.data.netCents < 0
                  ? 'text-destructive mt-0.5 text-2xl font-semibold tabular-nums'
                  : 'mt-0.5 text-2xl font-semibold tabular-nums'
              }
            >
              {brl(summary.data.netCents)}
            </p>
          </Card>
        </div>
      )}
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <SearchInput
            className="min-w-60"
            placeholder="Buscar por descrição ou categoria"
            value={search}
            onChange={setSearch}
          />
          <div className="w-44">
            <Select
              aria-label="Situação"
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
            >
              <option value="open">Situação: em aberto</option>
              <option value="settled">Situação: quitados</option>
              <option value="all">Situação: todos</option>
            </Select>
          </div>
          <ClearFilters
            active={filtered}
            onClear={() => {
              setSearch('');
              setStatus('open');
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
            icon={Landmark}
            title="Nenhum lançamento encontrado"
            description={filtered ? 'Tente outro termo de busca ou limpe os filtros.' : undefined}
          />
        )}
        {data && data.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Data" sortKey="date" sort={sort} onSort={toggle} />
                  <SortHeader
                    label="Categoria"
                    sortKey="category"
                    sort={sort}
                    onSort={toggle}
                    className="hidden sm:table-cell"
                  />
                  <SortHeader label="Descrição" sortKey="description" sort={sort} onSort={toggle} />
                  <SortHeader
                    label="Valor"
                    sortKey="amount"
                    sort={sort}
                    onSort={toggle}
                    align="right"
                    className="text-right"
                  />
                  <Th className="hidden sm:table-cell">Situação</Th>
                  <Th className="w-24" />
                </tr>
              </Thead>
              <tbody>
                {items.map((a) => (
                  <LinkTr
                    key={a.id}
                    onOpen={() =>
                      void navigate({ to: '/admin/company-accounts/$id', params: { id: a.id } })
                    }
                  >
                    <Td className="text-muted-foreground tabular-nums">{dateBR(a.date)}</Td>
                    <Td className="hidden sm:table-cell">
                      <Badge variant={a.category.type === 'ASSET' ? 'success' : 'warning'}>
                        {a.category.name}
                      </Badge>
                    </Td>
                    <Td>{a.description}</Td>
                    <Td className="text-right font-medium tabular-nums">{brl(a.amountCents)}</Td>
                    <Td className="hidden sm:table-cell">
                      <Badge variant={a.settled ? 'neutral' : 'info'}>
                        {a.settled ? 'Quitado' : 'Em aberto'}
                      </Badge>
                    </Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/admin/company-accounts/$id" params={{ id: a.id }}>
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
