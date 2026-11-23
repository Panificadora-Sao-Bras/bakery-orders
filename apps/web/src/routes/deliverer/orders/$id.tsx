import { Link, createFileRoute } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderDetails } from '@/features/orders/order-details';
import { useOrder } from '@/features/orders/queries';

export const Route = createFileRoute('/deliverer/orders/$id')({ component: OrderDetailsPage });

function OrderDetailsPage() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useOrder(id);
  return (
    <div className="flex flex-col gap-4">
      <Link to="/deliverer" className="text-muted-foreground flex items-center gap-1.5 text-sm">
        <ArrowLeft className="size-4" /> Meus pedidos
      </Link>
      {isPending && <Skeleton className="h-64" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && <OrderDetails order={data} />}
    </div>
  );
}
