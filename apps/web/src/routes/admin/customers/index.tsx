import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Pencil, Plus, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { AtivoBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useClientes } from '@/features/clientes/queries';
import { useDebounced } from '@/lib/use-debounced';
import { formatarDocumento } from '@/lib/format';

export const Route = createFileRoute('/admin/clientes/')({ component: ClientesPage });

function ClientesPage() {
  const [busca, setBusca] = useState('');
  const [inativos, setInativos] = useState(false);
  const termo = useDebounced(busca);
  const { data, isPending, error } = useClientes(termo, inativos);

  return (
    <>
      <PageHeader
        titulo="Clientes"
        descricao="Quem recebe as entregas da distribuidora."
        acoes={
          <Button asChild>
            <Link to="/admin/clientes/novo">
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
              placeholder="Buscar por nome, documento ou telefone"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </div>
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
            <Skeleton className="h-10" />
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.length === 0 && (
          <EmptyState
            icone={Users}
            titulo={termo ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
            descricao={
              termo
                ? 'Tente outro termo de busca.'
                : 'Cadastre o primeiro cliente para começar a registrar pedidos.'
            }
            acao={
              !termo && (
                <Button asChild>
                  <Link to="/admin/clientes/novo">
                    <Plus /> Novo cliente
                  </Link>
                </Button>
              )
            }
          />
        )}
        {data && data.length > 0 && (
          <Table>
            <Thead>
              <tr>
                <Th>Cliente</Th>
                <Th className="hidden md:table-cell">Documento</Th>
                <Th className="hidden sm:table-cell">Telefone</Th>
                <Th>Situação</Th>
                <Th className="w-24" />
              </tr>
            </Thead>
            <tbody>
              {data.map((c) => (
                <Tr key={c.id}>
                  <Td>
                    <p className="font-medium">{c.nome}</p>
                    {c.endereco && (
                      <p className="text-muted-foreground max-w-xs truncate text-xs">
                        {c.endereco}
                      </p>
                    )}
                  </Td>
                  <Td className="text-muted-foreground hidden md:table-cell">
                    {formatarDocumento(c.documento)}
                  </Td>
                  <Td className="text-muted-foreground hidden sm:table-cell">
                    {c.telefone ?? '—'}
                  </Td>
                  <Td>
                    <AtivoBadge ativo={c.ativo} />
                  </Td>
                  <Td className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/admin/clientes/$id" params={{ id: c.id }}>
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
