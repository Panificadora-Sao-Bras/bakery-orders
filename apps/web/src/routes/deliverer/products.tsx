import { createFileRoute } from '@tanstack/react-router';
import { Package } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useProdutos } from '@/features/produtos/queries';
import { brl } from '@/lib/format';

export const Route = createFileRoute('/entregador/produtos')({ component: ProdutosConsulta });

function ProdutosConsulta() {
  const { data, isPending } = useProdutos();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Produtos</h1>
        <p className="text-muted-foreground text-sm">Preços vigentes.</p>
      </div>
      {isPending && <Skeleton className="h-32" />}
      {data?.length === 0 && (
        <Card>
          <EmptyState icone={Package} titulo="Nenhum produto ativo" />
        </Card>
      )}
      <Card className="divide-y">
        {data?.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{p.nome}</p>
              {p.descricao && (
                <p className="text-muted-foreground truncate text-xs">{p.descricao}</p>
              )}
            </div>
            <p className="font-semibold tabular-nums">
              {brl(p.precoAtualCentavos)}{' '}
              <span className="text-muted-foreground text-xs font-normal">/ {p.unidade}</span>
            </p>
          </div>
        ))}
      </Card>
    </div>
  );
}
