import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import {
  Banknote,
  ClipboardList,
  FileUp,
  LayoutDashboard,
  Plus,
  Send,
  SendHorizontal,
  UserRound,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { HelpToggle } from '@/components/shared/help-toggle';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { ClientExport } from '@/features/customers/client-export';
import { CustomerAccount } from '@/features/customers/customer-account';
import { CustomerForm } from '@/features/customers/customer-form';
import { CustomerInsightsPanel } from '@/features/customers/customer-insights';
import { CustomerOrders } from '@/features/customers/customer-orders';
import { CustomerPrivacy } from '@/features/customers/customer-privacy';
import { useCustomer, useCustomerInsights, useUpdateCustomer } from '@/features/customers/queries';
import { CustomerImport } from '@/features/import/customer-import';
import { WhatsappImport } from '@/features/import/whatsapp/whatsapp-import';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { HideValuesButton } from '@/features/reports/privacy';

const NO_DATA_TITLE = 'Nenhum dado de pedido, pagamento ou débito cadastrado';

type Tab = 'dashboard' | 'perfil' | 'pagamentos' | 'pedidos' | 'cliente' | 'importar';

export const Route = createFileRoute('/admin/customers/$id')({
  validateSearch: z.object({
    tab: z.enum(['dashboard', 'perfil', 'pagamentos', 'pedidos', 'cliente', 'importar']).optional(),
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
  const insights = useCustomerInsights(id);
  // A new customer (or one with no movement at all) has nothing to send yet.
  const noData =
    !!insights.data &&
    insights.data.monthly.length === 0 &&
    insights.data.orderCount === 0 &&
    insights.data.paidCents === 0 &&
    insights.data.balanceCents === 0 &&
    insights.data.openingBalanceCents === 0;
  const [editing, setEditing] = useState(false);
  const [paying, setPaying] = useState(false);

  return (
    <>
      <PageHeader
        title={data?.name ?? 'Cliente'}
        back={{ to: '/admin/customers', label: 'Clientes' }}
        actions={
          <>
            <HideValuesButton />
            {data && (
              <>
                <Button asChild variant="outline">
                  <Link to="/admin/orders/new" search={{ customerId: data.id }}>
                    <Plus /> Novo pedido
                  </Link>
                </Button>
                <Button type="button" onClick={() => setPaying(true)}>
                  <Banknote /> Novo pagamento
                </Button>
              </>
            )}
            <HelpToggle />
          </>
        }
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
              { value: 'perfil', label: 'Perfil', icon: UserRound },
              { value: 'pagamentos', label: 'Pagamentos', icon: Wallet },
              { value: 'pedidos', label: 'Pedidos', icon: ClipboardList },
              {
                value: 'cliente',
                label: 'Exportação',
                icon: Send,
                disabled: noData,
                hint: NO_DATA_TITLE,
              },
              { value: 'importar', label: 'Importar', icon: FileUp },
            ]}
          />

          {tab === 'dashboard' && <CustomerInsightsPanel customerId={data.id} />}

          {tab === 'perfil' && (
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
              <CustomerPrivacy customer={data} />
            </div>
          )}

          {tab === 'pagamentos' && (
            <CustomerAccount customerId={data.id} customerName={data.name} />
          )}

          {tab === 'pedidos' && <CustomerOrders customerId={data.id} />}

          {tab === 'cliente' && noData && (
            <Card>
              <EmptyState
                icon={SendHorizontal}
                title={NO_DATA_TITLE}
                description="A exportação para o cliente fica disponível quando ele tiver pedidos, pagamentos ou saldo anterior. Para trazer o histórico dele de uma planilha, use a aba Importar."
              />
            </Card>
          )}

          {tab === 'cliente' && !noData && (
            <ClientExport customer={data} initialPeriod={from && to ? { from, to } : undefined} />
          )}

          {tab === 'importar' && (
            <div className="flex flex-col gap-6">
              <CustomerImport customer={data} />
              <WhatsappImport customer={data} />
            </div>
          )}
        </>
      )}
      {data && (
        <PaymentDialog
          open={paying}
          onClose={() => setPaying(false)}
          customerId={data.id}
          customerName={data.name}
        />
      )}
    </>
  );
}
