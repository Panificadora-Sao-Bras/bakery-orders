import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { CompanyAccountForm } from '@/features/company-accounts/company-account-form';
import { useCreateCompanyAccount } from '@/features/company-accounts/queries';

export const Route = createFileRoute('/admin/company-accounts/new')({ component: NewAccount });

function NewAccount() {
  const navigate = useNavigate();
  const create = useCreateCompanyAccount();
  return (
    <>
      <PageHeader
        title="Novo lançamento"
        back={{ to: '/admin/company-accounts', label: 'Patrimônio' }}
      />
      <div>
        <CompanyAccountForm
          pending={create.isPending}
          error={create.error?.message}
          onSubmit={({ settled: _settled, dueDate, ...input }) =>
            create.mutate(
              { ...input, dueDate: dueDate || undefined },
              {
                onSuccess: () => {
                  toast.success('Lançamento registrado');
                  void navigate({ to: '/admin/company-accounts' });
                },
              },
            )
          }
        />
      </div>
    </>
  );
}
