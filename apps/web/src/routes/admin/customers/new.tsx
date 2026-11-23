import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { CustomerForm } from '@/features/customers/customer-form';
import { useCreateCustomer } from '@/features/customers/queries';

export const Route = createFileRoute('/admin/customers/new')({ component: NewCustomer });

function NewCustomer() {
  const navigate = useNavigate();
  const create = useCreateCustomer();
  return (
    <>
      <PageHeader title="Novo cliente" back={{ to: '/admin/customers', label: 'Clientes' }} />
      <CustomerForm
        pending={create.isPending}
        error={create.error?.message}
        onSubmit={({ active: _active, ...input }) =>
          create.mutate(input, {
            onSuccess: () => {
              toast.success('Cliente cadastrado');
              void navigate({ to: '/admin/customers' });
            },
          })
        }
      />
    </>
  );
}
