import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Pencil, Plus, UserCog } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Select } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { LinkTr, Table, Td, Th, Thead } from '@/components/ui/table';
import { useUsers } from '@/features/users/queries';
import { matchesSearch, type Role } from '@orders/shared';
import { ROLE_LABEL } from '@/lib/labels';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/users/')({ component: UsersPage });

function UsersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<Role | ''>('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'all'>('active');
  const { data: all, isPending, error } = useUsers(status !== 'active');
  const data = all?.filter(
    (u) =>
      (status === 'all' || u.active === (status === 'active')) &&
      (!role || u.role === role) &&
      matchesSearch(search, [u.name, u.login, ROLE_LABEL[u.role]]),
  );
  const filtered = status !== 'active' || !!search || !!role;
  const { sort, toggle, resetKey } = useSort<'name' | 'login' | 'role' | 'active'>({
    key: 'name',
    dir: 'asc',
  });
  const sorted = useSorted(data, sort, {
    name: (u) => u.name,
    login: (u) => u.login,
    role: (u) => ROLE_LABEL[u.role],
    active: (u) => u.active,
  });
  const { items, pagination } = usePaged(sorted, 15, `${search}|${role}|${status}|${resetKey}`);

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Administradores e entregadores com acesso ao sistema."
        actions={
          <Button asChild>
            <Link to="/admin/users/new">
              <Plus /> Novo usuário
            </Link>
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <SearchInput
            className="min-w-60"
            placeholder="Buscar por nome ou login"
            value={search}
            onChange={setSearch}
          />
          <div className="w-44">
            <Select
              aria-label="Papel"
              value={role}
              onChange={(e) => setRole(e.target.value as Role | '')}
            >
              <option value="">Papel: todos</option>
              {Object.entries(ROLE_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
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
              setRole('');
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
            icon={UserCog}
            title="Nenhum usuário encontrado"
            description={filtered ? 'Tente outro termo de busca ou limpe os filtros.' : undefined}
          />
        )}
        {data && data.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Nome" sortKey="name" sort={sort} onSort={toggle} />
                  <SortHeader
                    label="Login"
                    sortKey="login"
                    sort={sort}
                    onSort={toggle}
                    className="hidden sm:table-cell"
                  />
                  <SortHeader label="Papel" sortKey="role" sort={sort} onSort={toggle} />
                  <SortHeader label="Situação" sortKey="active" sort={sort} onSort={toggle} />
                  <Th className="w-24" />
                </tr>
              </Thead>
              <tbody>
                {items.map((u) => (
                  <LinkTr
                    key={u.id}
                    onOpen={() => void navigate({ to: '/admin/users/$id', params: { id: u.id } })}
                  >
                    <Td className="font-medium">{u.name}</Td>
                    <Td className="text-muted-foreground hidden sm:table-cell">@{u.login}</Td>
                    <Td>
                      <Badge variant={u.role === 'ADMIN' ? 'info' : 'neutral'}>
                        {ROLE_LABEL[u.role]}
                      </Badge>
                    </Td>
                    <Td>
                      <ActiveBadge active={u.active} />
                    </Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/admin/users/$id" params={{ id: u.id }}>
                          <Pencil /> Editar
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
