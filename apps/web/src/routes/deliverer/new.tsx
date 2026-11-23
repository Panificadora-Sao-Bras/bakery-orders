import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { PedidoForm } from '@/features/pedidos/pedido-form';

export const Route = createFileRoute('/entregador/novo')({ component: NovoPedido });

function NovoPedido() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Novo pedido</h1>
        <p className="text-muted-foreground text-sm">
          Registre a entrega no momento em que acontece.
        </p>
      </div>
      <PedidoForm
        modo="entregador"
        onCriado={(p) => void navigate({ to: '/entregador/pedidos/$id', params: { id: p.id } })}
      />
    </div>
  );
}
