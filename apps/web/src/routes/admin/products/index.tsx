import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Eye, Package, Plus } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Pagination } from '@/components/shared/pagination';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useProducts } from '@/features/products/queries';
import { brl } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';

export const Route = createFileRoute('/admin/products/')({ component: ProductsPage });

function ProductsPage() {
  const [inactive, setInactive] = useState(false);
  const { data, isPending, error } = useProducts(inactive);
  const { items, pagination } = usePaged(data, 15, inactive);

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
          <EmptyState icon={Package} title="Nenhum produto encontrado" />
        )}
        {data && data.length > 0 && (
          <>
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
                {items.map((p) => (
                  <Tr key={p.id} className={p.active ? undefined : 'text-muted-foreground'}>
                    <Td>
                      <p className="font-medium">{p.name}</p>
                      {p.description && (
                        <p className="text-muted-foreground max-w-sm truncate text-xs">
                          {p.description}
                        </p>
                      )}
                    </Td>
                    <Td className="text-muted-foreground">{p.unit}</Td>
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
