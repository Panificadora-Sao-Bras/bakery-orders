import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomerAccount } from '@/features/customers/customer-account';
import { CustomerForm } from '@/features/customers/customer-form';
import { useUpdateCustomer, useCustomer } from '@/features/customers/queries';

export const Route = createFileRoute('/admin/customers/$id')({ component: EditCustomer });

function EditCustomer() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, isPending, error } = useCustomer(id);
  const update = useUpdateCustomer(id);
  return (
    <>
      <PageHeader
        title={data?.name ?? 'Editar cliente'}
        back={{ to: '/admin/customers', label: 'Clientes' }}
      />
      {isPending && <Skeleton className="h-72 max-w-2xl" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <CustomerForm
            customer={data}
            pending={update.isPending}
            error={update.error?.message}
            onSubmit={(v) =>
              update.mutate(v, {
                onSuccess: () => {
                  toast.success('Cliente atualizado');
                  void navigate({ to: '/admin/customers' });
                },
              })
            }
          />
          <CustomerAccount customerId={data.id} customerName={data.name} />
        </div>
      )}
    </>
  );
}
