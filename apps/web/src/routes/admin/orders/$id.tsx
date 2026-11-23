import { createFileRoute } from '@tanstack/react-router';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderDetails } from '@/features/orders/order-details';
import { useOrder } from '@/features/orders/queries';

export const Route = createFileRoute('/admin/orders/$id')({ component: OrderDetailsPage });

function OrderDetailsPage() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useOrder(id);
  return (
    <>
      <PageHeader
        title={
          data
            ? `${data.type === 'OPENING_BALANCE' ? 'Saldo anterior de' : 'Pedido de'} ${data.customer.name}`
            : 'Pedido'
        }
        back={{ to: '/admin/orders', label: 'Pedidos' }}
      />
      <div className="max-w-4xl">
        {isPending && <Skeleton className="h-64" />}
        {error && <p className="text-destructive text-sm">{error.message}</p>}
        {data && <OrderDetails order={data} admin />}
      </div>
    </>
  );
}
