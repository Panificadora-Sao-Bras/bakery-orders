import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { PageHeader } from '@/components/shared/page-header';
import { OrderForm } from '@/features/orders/order-form';

export const Route = createFileRoute('/admin/orders/new')({ component: NewOrder });

function NewOrder() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Novo pedido" back={{ to: '/admin/orders', label: 'Pedidos' }} />
      <OrderForm
        mode="admin"
        onCreated={(p) => void navigate({ to: '/admin/orders/$id', params: { id: p.id } })}
        onCancel={() => void navigate({ to: '/admin/orders' })}
      />
    </>
  );
}
