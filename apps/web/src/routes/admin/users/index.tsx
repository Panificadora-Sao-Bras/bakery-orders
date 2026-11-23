import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Pencil, Plus, UserCog } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { AtivoBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useUsuarios } from '@/features/usuarios/queries';
import { PAPEL_LABEL } from '@/lib/labels';

export const Route = createFileRoute('/admin/usuarios/')({ component: UsuariosPage });

function UsuariosPage() {
  const [inativos, setInativos] = useState(false);
  const { data, isPending, error } = useUsuarios(inativos);

  return (
    <>
      <PageHeader
        titulo="Usuários"
        descricao="Administradores e entregadores com acesso ao sistema."
        acoes={
          <Button asChild>
            <Link to="/admin/usuarios/novo">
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
              checked={inativos}
              onChange={(e) => setInativos(e.target.checked)}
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
          <EmptyState icone={UserCog} titulo="Nenhum usuário encontrado" />
        )}
        {data && data.length > 0 && (
          <Table>
            <Thead>
              <tr>
                <Th>Nome</Th>
                <Th>Login</Th>
                <Th>Papel</Th>
                <Th>Situação</Th>
                <Th className="w-24" />
              </tr>
            </Thead>
            <tbody>
              {data.map((u) => (
                <Tr key={u.id}>
                  <Td className="font-medium">{u.nome}</Td>
                  <Td className="text-muted-foreground">@{u.login}</Td>
                  <Td>
                    <Badge variant={u.papel === 'ADMIN' ? 'info' : 'neutral'}>
                      {PAPEL_LABEL[u.papel]}
                    </Badge>
                  </Td>
                  <Td>
                    <AtivoBadge ativo={u.ativo} />
                  </Td>
                  <Td className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/admin/usuarios/$id" params={{ id: u.id }}>
                        <Pencil /> Editar
                      </Link>
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
