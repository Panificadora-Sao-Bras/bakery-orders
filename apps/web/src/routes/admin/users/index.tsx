import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Pencil, Plus, UserCog } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useUsers } from '@/features/users/queries';
import { ROLE_LABEL } from '@/lib/labels';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/users/')({ component: UsersPage });

function UsersPage() {
  const [inactive, setInactive] = useState(false);
  const { data, isPending, error } = useUsers(inactive);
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
  const { items, pagination } = usePaged(sorted, 15, `${inactive}|${resetKey}`);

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
        <div className="flex items-center justify-end border-b px-4 py-3">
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
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.length === 0 && (
          <EmptyState icon={UserCog} title="Nenhum usuário encontrado" />
        )}
        {data && data.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Nome" sortKey="name" sort={sort} onSort={toggle} />
                  <SortHeader label="Login" sortKey="login" sort={sort} onSort={toggle} />
                  <SortHeader label="Papel" sortKey="role" sort={sort} onSort={toggle} />
                  <SortHeader label="Situação" sortKey="active" sort={sort} onSort={toggle} />
                  <Th className="w-24" />
                </tr>
              </Thead>
              <tbody>
                {items.map((u) => (
                  <Tr key={u.id}>
                    <Td className="font-medium">{u.name}</Td>
                    <Td className="text-muted-foreground">@{u.login}</Td>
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
                  </Tr>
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
