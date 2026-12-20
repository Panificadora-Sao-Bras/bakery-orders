import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Eye, Plus, UsersRound } from 'lucide-react';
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
import { useEmployees } from '@/features/employees/queries';
import { matchesSearch } from '@orders/shared';
import { brl, dateBR } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/employees/')({ component: EmployeesPage });

function EmployeesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'all'>('active');
  const { data: all, isPending, error } = useEmployees(status !== 'active');
  const data = all?.filter(
    (e) =>
      (status === 'all' || e.active === (status === 'active')) &&
      matchesSearch(search, [e.name, e.position, e.phone]),
  );
  const filtered = status !== 'active' || !!search;
  const { sort, toggle, resetKey } = useSort<'name' | 'position' | 'hiredAt' | 'salary' | 'active'>(
    { key: 'name', dir: 'asc' },
    ['salary'],
  );
  const sorted = useSorted(data, sort, {
    name: (e) => e.name,
    position: (e) => e.position,
    hiredAt: (e) => e.hiredAt,
    salary: (e) => e.currentSalaryCents,
    active: (e) => e.active,
  });
  const { items, pagination } = usePaged(sorted, 15, `${search}|${status}|${resetKey}`);

  return (
    <>
      <PageHeader
        title="Funcionários"
        description="Equipe da padaria e histórico de salário."
        actions={
          <Button asChild>
            <Link to="/admin/employees/new">
              <Plus /> Novo funcionário
            </Link>
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <SearchInput
            className="min-w-60"
            placeholder="Buscar por nome, cargo ou telefone"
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
            icon={UsersRound}
            title="Nenhum funcionário encontrado"
            description={filtered ? 'Tente outro termo de busca ou limpe os filtros.' : undefined}
          />
        )}
        {data && data.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Nome" sortKey="name" sort={sort} onSort={toggle} />
                  <SortHeader label="Cargo" sortKey="position" sort={sort} onSort={toggle} />
                  <SortHeader
                    label="Admissão"
                    sortKey="hiredAt"
                    sort={sort}
                    onSort={toggle}
                    className="hidden md:table-cell"
                  />
                  <SortHeader
                    label="Salário"
                    sortKey="salary"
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
                {items.map((e) => (
                  <LinkTr
                    key={e.id}
                    className={e.active ? undefined : 'text-muted-foreground'}
                    onOpen={() =>
                      void navigate({ to: '/admin/employees/$id', params: { id: e.id } })
                    }
                  >
                    <Td>
                      <p className="font-medium">{e.name}</p>
                      {e.phone && <p className="text-muted-foreground text-xs">{e.phone}</p>}
                    </Td>
                    <Td className="text-muted-foreground">{e.position}</Td>
                    <Td className="text-muted-foreground hidden tabular-nums md:table-cell">
                      {dateBR(e.hiredAt)}
                    </Td>
                    <Td className="text-right font-medium tabular-nums">
                      {brl(e.currentSalaryCents)}
                    </Td>
                    <Td>
                      <ActiveBadge active={e.active} />
                    </Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/admin/employees/$id" params={{ id: e.id }}>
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
