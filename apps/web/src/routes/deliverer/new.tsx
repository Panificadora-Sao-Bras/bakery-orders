import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { OrderForm } from '@/features/orders/order-form';

export const Route = createFileRoute('/deliverer/new')({ component: NewOrder });

function NewOrder() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Novo pedido</h1>
        <p className="text-muted-foreground text-sm">
          Registre a entrega no momento em que acontece.
        </p>
      </div>
      <OrderForm
        mode="entregador"
        onCreated={(p) => void navigate({ to: '/deliverer/orders/$id', params: { id: p.id } })}
        onCancel={() => void navigate({ to: '/deliverer' })}
      />
    </div>
  );
}
