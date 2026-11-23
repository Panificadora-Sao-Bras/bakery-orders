import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { ChevronRight, ClipboardList, Plus } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { EntregaBadge, PagamentoBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { usePedidos } from '@/features/pedidos/queries';
import { addDias, brl, dataBR, hojeISO, plural } from '@/lib/format';
import { cn } from '@/lib/utils';

export const Route = createFileRoute('/entregador/')({ component: MeusPedidos });

const PERIODOS = [
  { id: 'hoje', label: 'Hoje' },
  { id: '7d', label: '7 dias' },
  { id: 'todos', label: 'Todos' },
] as const;

function MeusPedidos() {
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]['id']>('hoje');
  const hoje = hojeISO();
  const { data, isPending, error } = usePedidos({
    de: periodo === 'hoje' ? hoje : periodo === '7d' ? addDias(hoje, -6) : undefined,
    ate: periodo === 'todos' ? undefined : hoje,
    pageSize: 50,
  });

  const ativos = data?.itens.filter((p) => p.statusEntrega !== 'CANCELADO') ?? [];
  const total = ativos.reduce((s, p) => s + p.totalCentavos, 0);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Meus pedidos</h1>
        <p className="text-muted-foreground text-sm">Pedidos que você registrou.</p>
      </div>

      <div className="bg-muted flex rounded-lg p-1" role="tablist">
        {PERIODOS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={periodo === p.id}
            onClick={() => setPeriodo(p.id)}
            className={cn(
              'h-8 flex-1 rounded-md text-sm font-medium transition-colors',
              periodo === p.id ? 'bg-card shadow-sm' : 'text-muted-foreground',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {data && data.itens.length > 0 && (
        <Card className="bg-primary text-primary-foreground flex items-center justify-between border-0 p-4">
          <div>
            <p className="text-xs text-white/70">{plural(ativos.length, 'pedido', 'pedidos')}</p>
            <p className="text-2xl font-semibold tabular-nums">{brl(total)}</p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link to="/entregador/novo">
              <Plus /> Novo
            </Link>
          </Button>
        </Card>
      )}

      {isPending && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      )}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && data.itens.length === 0 && (
        <Card>
          <EmptyState
            icone={ClipboardList}
            titulo="Nenhum pedido por aqui"
            descricao="Quando você registrar uma entrega, ela aparece nesta lista."
            acao={
              <Button asChild>
                <Link to="/entregador/novo">
                  <Plus /> Registrar pedido
                </Link>
              </Button>
            }
          />
        </Card>
      )}
      <ul className="flex flex-col gap-3">
        {data?.itens.map((p) => (
          <li key={p.id}>
            <Link to="/entregador/pedidos/$id" params={{ id: p.id }}>
              <Card className="hover:bg-accent/40 flex items-center gap-3 p-4 transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.cliente.nome}</p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {dataBR(p.dataEntrega)} · {plural(p.qtdItens, 'item', 'itens')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <EntregaBadge status={p.statusEntrega} />
                    <PagamentoBadge status={p.statusPagamento} />
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{brl(p.totalCentavos)}</p>
                </div>
                <ChevronRight className="text-muted-foreground size-4" />
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
