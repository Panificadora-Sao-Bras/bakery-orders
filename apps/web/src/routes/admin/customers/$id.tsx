import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { FileUp, LayoutDashboard, Send, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { ClientExport } from '@/features/customers/client-export';
import { CustomerAccount } from '@/features/customers/customer-account';
import { CustomerForm } from '@/features/customers/customer-form';
import { CustomerInsightsPanel } from '@/features/customers/customer-insights';
import { CustomerOrders } from '@/features/customers/customer-orders';
import { useUpdateCustomer, useCustomer } from '@/features/customers/queries';
import { CustomerImport } from '@/features/import/customer-import';

type Tab = 'dashboard' | 'gerencia' | 'cliente' | 'importar';

export const Route = createFileRoute('/admin/customers/$id')({
  validateSearch: z.object({
    tab: z.enum(['dashboard', 'gerencia', 'cliente', 'importar']).optional(),
    // Period brought from the Painel into the export tab.
    from: z.string().optional(),
    to: z.string().optional(),
  }),
  component: CustomerPage,
});

function CustomerPage() {
  const { id } = Route.useParams();
  const { tab = 'dashboard', from, to } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { data, isPending, error } = useCustomer(id);
  const update = useUpdateCustomer(id);
  const [editing, setEditing] = useState(false);

  return (
    <>
      <PageHeader
        title={data?.name ?? 'Cliente'}
        back={{ to: '/admin/customers', label: 'Clientes' }}
      />
      {isPending && <Skeleton className="h-72" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <>
          <Tabs<Tab>
            value={tab}
            onChange={(t) =>
              void navigate({ search: { tab: t === 'dashboard' ? undefined : t }, replace: true })
            }
            items={[
              { value: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { value: 'gerencia', label: 'Gerência', icon: SlidersHorizontal },
              { value: 'cliente', label: 'Exportação para cliente', icon: Send },
              { value: 'importar', label: 'Importar', icon: FileUp },
            ]}
          />

          {tab === 'dashboard' && <CustomerInsightsPanel customerId={data.id} />}

          {tab === 'gerencia' && (
            <div className="flex flex-col gap-6">
              <CustomerForm
                title="Dados do cliente"
                customer={data}
                readOnly={!editing}
                onEdit={() => setEditing(true)}
                onCancel={() => {
                  update.reset();
                  setEditing(false);
                }}
                pending={update.isPending}
                error={update.error?.message}
                onSubmit={(v) =>
                  update.mutate(v, {
                    onSuccess: () => {
                      toast.success('Cliente atualizado');
                      setEditing(false);
                    },
                  })
                }
              />
              <CustomerOrders customerId={data.id} />
              <CustomerAccount customerId={data.id} customerName={data.name} />
            </div>
          )}

          {tab === 'cliente' && (
            <ClientExport customer={data} initialPeriod={from && to ? { from, to } : undefined} />
          )}

          {tab === 'importar' && (
            <div className="flex flex-col gap-6">
              <CustomerImport customer={data} />
            </div>
          )}
        </>
      )}
    </>
  );
}
