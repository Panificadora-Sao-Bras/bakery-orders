import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Package, Pencil, Plus } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { AtivoBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useProdutos } from '@/features/produtos/queries';
import { brl } from '@/lib/format';

export const Route = createFileRoute('/admin/produtos/')({ component: ProdutosPage });

function ProdutosPage() {
  const [inativos, setInativos] = useState(false);
  const { data, isPending, error } = useProdutos(inativos);

  return (
    <>
      <PageHeader
        titulo="Produtos"
        descricao="Catálogo e preço atual. Cada alteração de preço fica registrada no histórico."
        acoes={
          <Button asChild>
            <Link to="/admin/produtos/novo">
              <Plus /> Novo produto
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
          <EmptyState icone={Package} titulo="Nenhum produto encontrado" />
        )}
        {data && data.length > 0 && (
          <Table>
            <Thead>
              <tr>
                <Th>Produto</Th>
                <Th>Unidade</Th>
                <Th className="text-right">Preço atual</Th>
                <Th>Situação</Th>
                <Th className="w-28" />
              </tr>
            </Thead>
            <tbody>
              {data.map((p) => (
                <Tr key={p.id} className={p.ativo ? undefined : 'text-muted-foreground'}>
                  <Td>
                    <p className="font-medium">{p.nome}</p>
                    {p.descricao && (
                      <p className="text-muted-foreground max-w-sm truncate text-xs">
                        {p.descricao}
                      </p>
                    )}
                  </Td>
                  <Td className="text-muted-foreground">{p.unidade}</Td>
                  <Td className="text-right font-medium tabular-nums">
                    {brl(p.precoAtualCentavos)}
                  </Td>
                  <Td>
                    <AtivoBadge ativo={p.ativo} />
                  </Td>
                  <Td className="text-right">
                    <Button asChild variant="ghost" size="sm">
                      <Link to="/admin/produtos/$id" params={{ id: p.id }}>
                        <Pencil /> Detalhes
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
