import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Eye, Minus, UserX } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { matchesSearch } from '@orders/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Pagination } from '@/components/shared/pagination';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { LinkTr, Table, Td, Th, Thead } from '@/components/ui/table';
import { bags, dateBR, plural, qty } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';
import { useSort, useSorted } from '@/lib/use-sort';
import { cn } from '@/lib/utils';
import type { PeriodFilter } from './queries';
import { useMetrics, useReceivableAging } from './queries';
import { useHideValues } from './privacy';

// Fresh debt is normal; the older it gets the louder the color (the last one is a real alert).
const BAND_COLOR = ['#2e7d32', '#f2c233', '#d98a1f', '#b42318'];

/** Aging of the open balance: how much is owed, and for how long. Not period-based. */
function AgingCard({ customerIds }: { customerIds: string[] }) {
  const { data, isPending, error } = useReceivableAging(customerIds);
  const { hidden, money: brl } = useHideValues();
  const chart = (data?.bands ?? []).map((b) => ({ ...b, value: b.receivableCents / 100 }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Idade da dívida</CardTitle>
        <CardDescription>
          Quanto está em aberto hoje, separado por há quantos dias cada pedido foi entregue. Não
          depende do período escolhido.
          {data?.oldestDays != null &&
            ` O pedido em aberto mais antigo tem ${plural(data.oldestDays, 'dia', 'dias')}.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending && <Skeleton className="h-64" />}
        {error && <p className="text-destructive text-sm">{error.message}</p>}
        {data && data.totalCents === 0 && (
          <p className="text-muted-foreground text-sm">Nenhum saldo em aberto.</p>
        )}
        {data && data.totalCents > 0 && (
          <div className="grid items-center gap-6 lg:grid-cols-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ left: -8, right: 4, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="#e7dfce" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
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
                  />
                  <Bar dataKey="value" name="Em aberto" radius={[3, 3, 0, 0]}>
                    {chart.map((b, i) => (
                      <Cell key={b.key} fill={BAND_COLOR[i]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ul className="flex flex-col divide-y text-sm">
              {data.bands.map((b, i) => (
                <li key={b.key} className="flex items-center gap-3 py-2.5">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: BAND_COLOR[i] }}
                  />
                  <span className="flex-1">
                    <span className="block font-medium">{b.label}</span>
                    <span className="text-muted-foreground text-xs">
                      {plural(b.orderCount, 'pedido', 'pedidos')} ·{' '}
                      {plural(b.customerCount, 'cliente', 'clientes')}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold tabular-nums">
                      {brl(b.receivableCents)}
                    </span>
                    <span className="text-muted-foreground text-xs tabular-nums">
                      {Math.round((b.receivableCents / data.totalCents) * 100)}%
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Average value of an order, in cents. */
const ticket = (invoicedCents: number, orders: number) =>
  orders > 0 ? Math.round(invoicedCents / orders) : 0;

const WEEKDAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // the week starts on Monday

/** One number against the previous period: arrow, percentage and the old value. */
function ComparisonCard({
  title,
  help,
  value,
  current,
  previous,
  previousLabel,
}: {
  title: string;
  /** Tooltip explaining the number. */
  help?: string;
  value: string;
  current: number;
  previous: number | null;
  previousLabel: string;
}) {
  const pct = previous === null || previous === 0 ? null : ((current - previous) / previous) * 100;
  const flat = previous === 0 && current === 0;
  const up = pct !== null && pct > 0.05;
  const down = pct !== null && pct < -0.05;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <Card className="p-5">
      <p className="text-muted-foreground text-sm" title={help}>
        {title}
      </p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
        {previous === null ? (
          <span className="text-muted-foreground">Sem período anterior para comparar</span>
        ) : (
          <>
            <span
              className={cn(
                'inline-flex items-center font-medium',
                up && 'text-success',
                down && 'text-destructive',
                !up && !down && 'text-muted-foreground',
              )}
            >
              <Icon className="size-3.5" />
              {flat ? 'igual' : pct === null ? 'novo' : `${Math.abs(pct).toFixed(0)}%`}
            </span>
            <span className="text-muted-foreground">vs. {previousLabel}</span>
          </>
        )}
      </p>
    </Card>
  );
}

function AtRiskCard({
  customerIds,
  from,
  to,
  all,
}: {
  customerIds: string[];
  from: string;
  to: string;
  all?: boolean;
}) {
  const { data } = useMetrics({ from, to, customerIds, all });
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { sort, toggle, resetKey } = useSort<'name' | 'last' | 'gap' | 'silence'>(
    { key: 'silence', dir: 'desc' },
    ['silence', 'last'],
  );
  const found = data?.atRisk.filter((c) => matchesSearch(search, [c.name, c.phone]));
  const sorted = useSorted(found, sort, {
    name: (c) => c.name,
    last: (c) => c.lastOrderDate,
    gap: (c) => c.avgGapDays,
    silence: (c) => c.daysSince,
  });
  const { items, pagination } = usePaged(sorted, 8, `${search}|${resetKey}`);
  const props = { sort, onSort: toggle };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Clientes em risco</CardTitle>
        <CardDescription>
          Clientes ativos que estão há muito mais tempo sem pedir do que costumam (pelo menos o
          dobro do intervalo habitual e 7 dias). Vale uma ligação. Não depende do período.
        </CardDescription>
      </CardHeader>
      {data && data.atRisk.length === 0 ? (
        <EmptyState
          icon={UserX}
          title="Nenhum cliente em risco"
          description="Todo mundo está pedindo no ritmo de sempre."
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 border-y px-5 py-3">
            <SearchInput
              className="min-w-52"
              placeholder="Buscar por nome ou telefone"
              value={search}
              onChange={setSearch}
            />
            <ClearFilters active={!!search} onClear={() => setSearch('')} />
          </div>
          {found?.length === 0 ? (
            <p className="text-muted-foreground p-5 text-sm">Nenhum cliente encontrado.</p>
          ) : (
            <>
              <Table>
                <Thead>
                  <tr>
                    <SortHeader label="Cliente" sortKey="name" {...props} />
                    <SortHeader label="Último pedido" sortKey="last" {...props} />
                    <SortHeader
                      label="Costuma pedir a cada"
                      sortKey="gap"
                      align="right"
                      className="hidden text-right sm:table-cell"
                      {...props}
                    />
                    <SortHeader
                      label="Sem pedir há"
                      sortKey="silence"
                      align="right"
                      className="text-right"
                      {...props}
                    />
                    <Th className="w-24" />
                  </tr>
                </Thead>
                <tbody>
                  {items.map((c) => (
                    <LinkTr
                      key={c.customerId}
                      onOpen={() =>
                        void navigate({ to: '/admin/customers/$id', params: { id: c.customerId } })
                      }
                    >
                      <Td>
                        <p className="font-medium">{c.name}</p>
                        <p className="text-muted-foreground text-xs">{c.phone ?? 'sem telefone'}</p>
                      </Td>
                      <Td className="whitespace-nowrap tabular-nums">{dateBR(c.lastOrderDate)}</Td>
                      <Td className="hidden text-right tabular-nums sm:table-cell">
                        {plural(Math.round(c.avgGapDays), 'dia', 'dias')}
                      </Td>
                      <Td className="text-right font-medium tabular-nums">
                        {plural(c.daysSince, 'dia', 'dias')}
                      </Td>
                      <Td className="text-right">
                        <Button asChild variant="ghost" size="sm">
                          <Link to="/admin/customers/$id" params={{ id: c.customerId }}>
                            <Eye /> Ver
                          </Link>
                        </Button>
                      </Td>
                    </LinkTr>
                  ))}
                </tbody>
              </Table>
              <Pagination {...pagination} />
            </>
          )}
        </>
      )}
    </Card>
  );
}

/** "Métricas" tab of the Painel: shares the period and customers chosen above it. */
export function MetricsTab({ filter }: { filter: PeriodFilter }) {
  const { data, isPending, isFetching, error } = useMetrics(filter);
  const { money: brl } = useHideValues();
  const c = data?.comparison;
  const previousLabel = data?.previous
    ? `${dateBR(data.previous.from)} a ${dateBR(data.previous.to)}`
    : '';
  const weekdays = WEEK_ORDER.map((w) => data?.weekdays[w])
    .filter((w) => w !== undefined)
    .map((w) => ({
      label: WEEKDAY[w.weekday],
      value: Math.round(w.avgBags * 10) / 10,
      days: w.days,
    }));
  const bestDay = [...weekdays].sort((a, b) => b.value - a.value)[0];
  const weekly = (data?.weekly ?? []).map((w) => ({
    label: `${w.weekStart.slice(8)}/${w.weekStart.slice(5, 7)}`,
    value: w.bags,
  }));

  return (
    <div
      className={cn(
        'flex flex-col gap-6',
        isFetching && !isPending ? 'opacity-60 transition-opacity' : 'transition-opacity',
      )}
    >
      {error && <p className="text-destructive text-sm">{error.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isPending || !c ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[98px]" />)
        ) : (
          <>
            <ComparisonCard
              title="Ticket médio"
              help="Valor médio de cada pedido: faturado ÷ pedidos."
              value={brl(ticket(c.invoicedCents.current, c.orderCount.current))}
              current={ticket(c.invoicedCents.current, c.orderCount.current)}
              previous={
                c.invoicedCents.previous === null || c.orderCount.previous === null
                  ? null
                  : ticket(c.invoicedCents.previous, c.orderCount.previous)
              }
              previousLabel={previousLabel}
            />
            <ComparisonCard
              title="Clientes que compraram"
              help="Quantos clientes fizeram pelo menos um pedido no período."
              value={String(c.buyerCount.current)}
              {...c.buyerCount}
              previousLabel={previousLabel}
            />
            <ComparisonCard
              title="Bolsas vendidas"
              value={bags(c.bags.current)}
              {...c.bags}
              previousLabel={previousLabel}
            />
            <ComparisonCard
              title="Pedidos"
              value={String(c.orderCount.current)}
              {...c.orderCount}
              previousLabel={previousLabel}
            />
          </>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Bolsas por dia da semana</CardTitle>
            <CardDescription>
              Média de bolsas vendidas em cada dia da semana no período
              {bestDay &&
                bestDay.value > 0 &&
                `. O dia mais forte é ${bestDay.label} (${qty(bestDay.value)} por dia)`}
              .
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weekdays} margin={{ left: -16, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} stroke="#e7dfce" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={48} />
                <Tooltip
                  cursor={{ fill: '#f3eee3' }}
                  formatter={(v) => [`${qty(Number(v))} bolsas por dia`, 'Média']}
                />
                <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                  {weekdays.map((d) => (
                    <Cell key={d.label} fill={d === bestDay ? '#2e7d32' : '#f2c233'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bolsas por semana</CardTitle>
            <CardDescription>
              Tendência do volume vendido, semana a semana (começando na segunda). Mostra no máximo
              as últimas 26 semanas.
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weekly} margin={{ left: -16, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke="#e7dfce" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  minTickGap={16}
                />
                <YAxis tickLine={false} axisLine={false} fontSize={12} width={48} />
                <Tooltip
                  formatter={(v) => [`${qty(Number(v))} bolsas`, 'Vendidas']}
                  labelFormatter={(l) => `Semana de ${l}`}
                />
                <Line
                  dataKey="value"
                  stroke="#2e7d32"
                  strokeWidth={2}
                  dot={weekly.length < 12}
                  type="monotone"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Saúde do caixa</CardTitle>
            <CardDescription>
              Quanto tempo o dinheiro demora a voltar e quanto da venda vira fiado.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-muted-foreground text-sm">Prazo médio de recebimento</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {data?.payment.avgDaysToPay == null
                  ? '—'
                  : plural(Math.round(data.payment.avgDaysToPay), 'dia', 'dias')}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                Da entrega ao pagamento, nos pagamentos recebidos no período (peso pelo valor).
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-sm">Vendido a prazo (fiado)</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {data?.payment.creditShare == null
                  ? '—'
                  : `${Math.round(data.payment.creditShare * 100)}%`}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                {data && data.payment.invoicedCents > 0
                  ? `${brl(data.payment.creditCents)} de ${brl(data.payment.invoicedCents)} faturados no período.`
                  : 'Nada faturado no período.'}
              </p>
            </div>
          </CardContent>
        </Card>
        <AgingCard customerIds={filter.customerIds} />
      </div>

      <AtRiskCard
        customerIds={filter.customerIds}
        from={filter.from}
        to={filter.to}
        all={filter.all}
      />
    </div>
  );
}
