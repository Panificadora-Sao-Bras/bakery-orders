import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { PageHeader } from '@/components/shared/page-header';
import { useCustomer } from '@/features/customers/queries';
import { OrderForm } from '@/features/orders/order-form';

export const Route = createFileRoute('/admin/orders/new')({
  validateSearch: z.object({ customerId: z.string().optional() }),
  component: NewOrder,
});

function NewOrder() {
  const navigate = useNavigate();
  const { customerId } = Route.useSearch();
  const customer = useCustomer(customerId ?? '');
  // Wait for the customer so the form starts with it already selected.
  const loading = !!customerId && customer.isPending;
  return (
    <>
      <PageHeader title="Novo pedido" back={{ to: '/admin/orders', label: 'Pedidos' }} />
      {!loading && (
        <OrderForm
          mode="admin"
          initialCustomer={customerId ? (customer.data ?? null) : null}
          onCreated={(p) => void navigate({ to: '/admin/orders/$id', params: { id: p.id } })}
          onCancel={() => void navigate({ to: '/admin/orders' })}
        />
      )}
    </>
  );
}
