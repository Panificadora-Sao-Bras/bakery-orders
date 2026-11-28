import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Banknote, Download, Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HelpToggle } from '@/components/shared/help-toggle';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { PeriodFilterBar, initialFilter } from '@/features/reports/period-filter';
import { useDashboard } from '@/features/reports/queries';
import { HideValuesButton, useHideValues } from '@/features/reports/privacy';
import { FinancialSummary } from '@/features/reports/financial-summary';
import { dateBR } from '@/lib/format';
import { PAYMENT_METHOD_LABEL } from '@/lib/labels';
import { usePaged } from '@/lib/use-paged';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const Route = createFileRoute('/admin/')({ component: DashboardPage });

function DashboardPage() {
  const [filter, setFilter] = useState(initialFilter);
  const [paying, setPaying] = useState<{ id: string; name: string } | null>(null);
  const { data, isError, error } = useDashboard(filter);
  const { hidden, money: brl } = useHideValues();
  const customers = usePaged(
    data?.topCustomers,
    8,
    `${filter.from}|${filter.to}|${filter.all}|${filter.customerIds.join(',')}`,
  );

  // The period the server really used (for "Tudo" it starts at the first movement).
  const period = data?.period ?? { from: filter.from, to: filter.to };
  const monthly = data?.granularity === 'month';
  const series = (data?.byDay ?? []).map((d) => ({
    label: monthly
      ? `${MONTHS[Number(d.date.slice(5, 7)) - 1]}/${d.date.slice(2, 4)}`
      : d.date.slice(8) + '/' + d.date.slice(5, 7),
    iso: d.date,
    invoiced: d.invoicedCents / 100,
    received: d.receivedCents / 100,
  }));
  const maxMethod = Math.max(1, ...(data?.byPaymentMethod ?? []).map((f) => f.totalCents));

  return (
    <>
      <PageHeader
        title="Painel"
        description={`Resultado de ${dateBR(period.from)} a ${dateBR(period.to)}, com os clientes e as exportações.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <HideValuesButton />
            <HelpToggle />
            <Button asChild>
              <Link to="/admin/orders/new">
                <Plus /> Novo pedido
              </Link>
            </Button>
          </div>
        }
      />
      <div className="flex flex-col gap-6">
        <PeriodFilterBar value={filter} onChange={setFilter} effectiveFrom={data?.period.from} />
        {isError && <p className="text-destructive text-sm">{error.message}</p>}
        <FinancialSummary input={data} filter={filter} />

        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Faturado e recebido por {monthly ? 'mês' : 'dia'}</CardTitle>
              <CardDescription>
                Faturado pelos pedidos e recebido pelos pagamentos do dia. Cancelados ficam de fora.
              </CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={series} margin={{ left: -8, right: 4, top: 8 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="#e7dfce" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    minTickGap={16}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    width={56}
                    tickFormatter={(v: number) => (hidden ? '••' : `R$ ${v}`)}
                  />
                  <Tooltip
                    cursor={{ fill: '#f3eee3' }}
                    formatter={(v) => brl(Math.round(Number(v) * 100))}
                    labelFormatter={(_, p) =>
                      monthly ? p?.[0]?.payload?.label : dateBR(p?.[0]?.payload?.iso)
                    }
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="invoiced" name="Faturado" fill="#f2c233" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="received" name="Recebido" fill="#2e7d32" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Por forma de pagamento</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {data?.byPaymentMethod.length === 0 && (
                <p className="text-muted-foreground text-sm">Sem pedidos no período.</p>
              )}
              {data?.byPaymentMethod.map((f) => (
                <div key={f.method}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium">{PAYMENT_METHOD_LABEL[f.method]}</span>
                    <span className="tabular-nums">{brl(f.totalCents)}</span>
                  </div>
                  <div className="bg-muted h-2 overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${(f.totalCents / maxMethod) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Maiores clientes</CardTitle>
            <CardDescription>Por valor faturado no período.</CardDescription>
          </CardHeader>
          <div className="pt-3">
            {data?.topCustomers.length === 0 ? (
              <p className="text-muted-foreground px-5 pb-5 text-sm">Sem pedidos no período.</p>
            ) : (
              <Table>
                <Thead>
                  <tr>
                    <Th>Cliente</Th>
                    <Th className="text-right">Faturado</Th>
                    <Th className="text-right">A receber hoje</Th>
                    <Th className="w-64" />
                  </tr>
                </Thead>
                <tbody>
                  {customers.items.map((c) => (
                    <Tr key={c.customerId}>
                      <Td className="font-medium">
                        <Link
                          to="/admin/customers/$id"
                          params={{ id: c.customerId }}
                          className="hover:text-primary hover:underline"
                        >
                          {c.name}
                        </Link>
                      </Td>
                      <Td className="text-right tabular-nums">{brl(c.invoicedCents)}</Td>
                      <Td className="text-right tabular-nums">{brl(c.receivableCents)}</Td>
                      <Td className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setPaying({ id: c.customerId, name: c.name })}
                          >
                            <Banknote /> Novo pagamento
                          </Button>
                          {/* Opens the customer's export tab with the period chosen here. */}
                          <Button asChild variant="ghost" size="sm">
                            <Link
                              to="/admin/customers/$id"
                              params={{ id: c.customerId }}
                              search={{ tab: 'cliente', from: period.from, to: period.to }}
                            >
                              <Download /> Exportar
                            </Link>
                          </Button>
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
            {data && data.topCustomers.length > 0 && <Pagination {...customers.pagination} />}
          </div>
        </Card>
      </div>
      <PaymentDialog
        open={paying !== null}
        onClose={() => setPaying(null)}
        customerId={paying?.id ?? ''}
        customerName={paying?.name}
      />
    </>
  );
}
