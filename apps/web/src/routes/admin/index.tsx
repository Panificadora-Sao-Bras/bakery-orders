import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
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
import { Tabs } from '@/components/ui/tabs';
import { MetricsTab } from '@/features/reports/metrics-tab';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SortHeader } from '@/components/ui/sort-header';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { NewPaymentButton } from '@/features/payments/new-payment-button';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { PeriodFilterBar, initialFilter } from '@/features/reports/period-filter';
import { useDashboard } from '@/features/reports/queries';
import { HideValuesButton, useHideValues } from '@/features/reports/privacy';
import { FinancialSummary } from '@/features/reports/financial-summary';
import { dateBR, qty } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';
import { matchesSearch } from '@orders/shared';
import { useSort, useSorted } from '@/lib/use-sort';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export const Route = createFileRoute('/admin/')({
  validateSearch: z.object({ tab: z.enum(['overview', 'metrics']).optional() }),
  component: DashboardPage,
});

function DashboardPage() {
  const { tab = 'overview' } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [filter, setFilter] = useState(initialFilter);
  const [paying, setPaying] = useState<{ id: string; name: string } | null>(null);
  const { data, isError, error } = useDashboard(filter);
  const { hidden, money: brl } = useHideValues();
  // Customers with an open balance first (largest debt on top); any column can be clicked.
  const customerSort = useSort<'name' | 'invoiced' | 'receivable'>(
    { key: 'receivable', dir: 'desc' },
    ['invoiced', 'receivable'],
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [onlyDebt, setOnlyDebt] = useState(false);
  const foundCustomers = data?.topCustomers.filter(
    (c) => (!onlyDebt || c.receivableCents > 0) && matchesSearch(customerSearch, [c.name]),
  );
  const sortedCustomers = useSorted(foundCustomers, customerSort.sort, {
    name: (c) => c.name,
    invoiced: (c) => c.invoicedCents,
    receivable: (c) => c.receivableCents,
  });
  const customers = usePaged(
    sortedCustomers,
    8,
    `${filter.from}|${filter.to}|${filter.all}|${filter.customerIds.join(',')}|${customerSort.resetKey}|${customerSearch}|${onlyDebt}`,
  );

  const products = usePaged(
    data?.byProduct,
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
  const sortProps = { sort: customerSort.sort, onSort: customerSort.toggle };
  const maxProduct = Math.max(1, ...(data?.byProduct ?? []).map((p) => p.quantity));
  const totalBags = (data?.byProduct ?? []).reduce((sum, p) => sum + p.quantity, 0);

  return (
    <>
      <PageHeader
        title="Painel"
        description={`Resultado de ${dateBR(period.from)} a ${dateBR(period.to)}, com os clientes e as exportações.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <HideValuesButton />
            <HelpToggle />
            <NewPaymentButton />
            <Button asChild>
              <Link to="/admin/orders/new">
                <Plus /> Novo pedido
              </Link>
            </Button>
          </div>
        }
      />
      <Tabs
        value={tab}
        onChange={(t) =>
          void navigate({ search: { tab: t === 'overview' ? undefined : t }, replace: true })
        }
        items={[
          { value: 'overview', label: 'Visão geral' },
          { value: 'metrics', label: 'Métricas' },
        ]}
      />
      <div className="flex flex-col gap-6">
        <PeriodFilterBar value={filter} onChange={setFilter} effectiveFrom={data?.period.from} />
        {isError && <p className="text-destructive text-sm">{error.message}</p>}
        {tab === 'metrics' && <MetricsTab filter={filter} />}
        {tab === 'overview' && (
          <>
            <FinancialSummary input={data} filter={filter} />

            <div className="grid gap-6 xl:grid-cols-3">
              <Card className="xl:col-span-2">
                <CardHeader>
                  <CardTitle>Faturado e recebido por {monthly ? 'mês' : 'dia'}</CardTitle>
                  <CardDescription>
                    Faturado pelos pedidos e recebido pelos pagamentos do dia. Cancelados ficam de
                    fora.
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
                      <Bar
                        dataKey="invoiced"
                        name="Faturado"
                        fill="#f2c233"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="received"
                        name="Recebido"
                        fill="#2e7d32"
                        radius={[3, 3, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Pães vendidos</CardTitle>
                  <CardDescription>
                    Quantidade por tipo de pão no período{' '}
                    {filter.customerIds.length > 0
                      ? 'e nos clientes escolhidos'
                      : 'e em todos os clientes'}
                    .
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {data?.byProduct.length === 0 && (
                    <p className="text-muted-foreground text-sm">Nenhum pão cadastrado.</p>
                  )}
                  {products.items.map((p) => (
                    <div key={p.productId}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-3">
                        <span className="truncate text-sm font-medium">
                          {p.name}
                          {!p.active && (
                            <span className="text-muted-foreground font-normal"> (inativo)</span>
                          )}
                        </span>
                        <span className="shrink-0 text-base font-semibold tabular-nums">
                          {brl(p.totalCents)}
                        </span>
                      </div>
                      <div className="bg-muted h-2.5 overflow-hidden rounded-full">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${(p.quantity / maxProduct) * 100}%` }}
                        />
                      </div>
                      <div className="text-muted-foreground mt-1 text-xs tabular-nums">
                        {qty(p.quantity)} un
                      </div>
                    </div>
                  ))}
                  {data && data.byProduct.length > 0 && (
                    <p className="text-muted-foreground border-t pt-3 text-sm">
                      Total:{' '}
                      <span className="text-foreground font-medium tabular-nums">
                        {qty(totalBags)}
                      </span>{' '}
                      {totalBags === 1 ? 'bolsa' : 'bolsas'}
                    </p>
                  )}
                </CardContent>
                {data && data.byProduct.length > 8 && <Pagination {...products.pagination} />}
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Maiores clientes</CardTitle>
                <CardDescription>
                  Clientes com saldo em aberto primeiro. Clique no título de uma coluna para
                  ordenar.
                </CardDescription>
              </CardHeader>
              <div className="flex flex-wrap items-center gap-3 border-b px-5 pt-3 pb-4">
                <SearchInput
                  className="min-w-52"
                  placeholder="Buscar cliente"
                  value={customerSearch}
                  onChange={setCustomerSearch}
                />
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="accent-primary size-4"
                    checked={onlyDebt}
                    onChange={(e) => setOnlyDebt(e.target.checked)}
                  />
                  Só com saldo em aberto
                </label>
                <ClearFilters
                  active={!!customerSearch || onlyDebt}
                  onClear={() => {
                    setCustomerSearch('');
                    setOnlyDebt(false);
                  }}
                />
              </div>
              <div className="pt-3">
                {data?.topCustomers.length === 0 ? (
                  <p className="text-muted-foreground px-5 pb-5 text-sm">Sem pedidos no período.</p>
                ) : foundCustomers?.length === 0 ? (
                  <p className="text-muted-foreground px-5 pb-5 text-sm">
                    Nenhum cliente encontrado. Ajuste ou limpe os filtros.
                  </p>
                ) : (
                  <Table>
                    <Thead>
                      <tr>
                        <SortHeader label="Cliente" sortKey="name" {...sortProps} />
                        <SortHeader
                          label="Faturado"
                          sortKey="invoiced"
                          align="right"
                          className="text-right"
                          {...sortProps}
                        />
                        <SortHeader
                          label="A receber hoje"
                          sortKey="receivable"
                          align="right"
                          className="text-right"
                          {...sortProps}
                        />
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
                {data && (foundCustomers?.length ?? 0) > 0 && (
                  <Pagination {...customers.pagination} />
                )}
              </div>
            </Card>
          </>
        )}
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
