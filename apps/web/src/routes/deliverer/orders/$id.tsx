import { Link, createFileRoute } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { PedidoDetalhe } from '@/features/pedidos/pedido-detalhe';
import { usePedido } from '@/features/pedidos/queries';

export const Route = createFileRoute('/entregador/pedidos/$id')({ component: PedidoPage });

function PedidoPage() {
  const { id } = Route.useParams();
  const { data, isPending, error } = usePedido(id);
  return (
    <div className="flex flex-col gap-4">
      <Link to="/entregador" className="text-muted-foreground flex items-center gap-1.5 text-sm">
        <ArrowLeft className="size-4" /> Meus pedidos
      </Link>
      {isPending && <Skeleton className="h-64" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && <PedidoDetalhe pedido={data} />}
    </div>
  );
}
