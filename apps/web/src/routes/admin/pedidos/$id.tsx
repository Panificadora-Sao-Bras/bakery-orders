import { createFileRoute } from '@tanstack/react-router';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { PedidoDetalhe } from '@/features/pedidos/pedido-detalhe';
import { usePedido } from '@/features/pedidos/queries';

export const Route = createFileRoute('/admin/pedidos/$id')({ component: PedidoPage });

function PedidoPage() {
  const { id } = Route.useParams();
  const { data, isPending, error } = usePedido(id);
  return (
    <>
      <PageHeader
        titulo={data ? `Pedido de ${data.cliente.nome}` : 'Pedido'}
        voltar={{ to: '/admin/pedidos', label: 'Pedidos' }}
      />
      <div className="max-w-4xl">
        {isPending && <Skeleton className="h-64" />}
        {error && <p className="text-destructive text-sm">{error.message}</p>}
        {data && <PedidoDetalhe pedido={data} admin />}
      </div>
    </>
  );
}
