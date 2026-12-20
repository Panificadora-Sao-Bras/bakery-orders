import { createFileRoute } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { CompanyAccountForm } from '@/features/company-accounts/company-account-form';
import { useCompanyAccount, useUpdateCompanyAccount } from '@/features/company-accounts/queries';
import { brl } from '@/lib/format';

export const Route = createFileRoute('/admin/company-accounts/$id')({ component: AccountDetails });

function AccountDetails() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useCompanyAccount(id);
  const update = useUpdateCompanyAccount(id);

  return (
    <>
      <PageHeader
        title={data?.description ?? 'Lançamento'}
        description={data ? `${data.category.name} · ${brl(data.amountCents)}` : undefined}
        back={{ to: '/admin/company-accounts', label: 'Patrimônio' }}
      />
      {isPending && <Skeleton className="h-72" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <div className="max-w-2xl">
          <CompanyAccountForm
            account={data}
            pending={update.isPending}
            error={update.error?.message}
            onSubmit={({ dueDate, ...v }) =>
              update.mutate(
                { ...v, dueDate: dueDate || null },
                { onSuccess: () => toast.success('Lançamento atualizado') },
              )
            }
          />
        </div>
      )}
    </>
  );
}
