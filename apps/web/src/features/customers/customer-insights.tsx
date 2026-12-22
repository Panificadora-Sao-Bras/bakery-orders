import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  HandCoins,
  Info,
  Receipt,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CustomerInsights } from '@orders/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { StatCard } from '@/components/shared/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { dateBR, plural, qty } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCustomerInsights } from './queries';
import { useHideValues } from '../reports/privacy';

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** '2026-04' -> 'abr/26' */
const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}`;
const reais = (cents: number) => cents / 100;
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const daysAgoText = (n: number) => (n === 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`);

// Palette from the bakery label (see index.css): gold for sales, green for money received.
const GOLD = '#f2c233';
const GREEN = '#2e7d32';
const DEBT = '#a8530a';
const DEBT_SOFT = '#fdf0d5';
const GRID = '#e7dfce';

type Tone = 'info' | 'success' | 'warning' | 'danger';
interface Line {
  tone: Tone;
  text: string;
}

/** Plain-language reading of the numbers. `money` masks values in anonymous mode. */
function readings(i: CustomerInsights, money: (cents: number) => string): Line[] {
  const out: Line[] = [];
  const billed = i.purchasedCents + i.openingBalanceCents;

  if (i.orderCount === 0 && i.balanceCents === 0) {
    return [{ tone: 'info', text: 'Este cliente ainda não tem pedidos.' }];
  }

  if (i.avgDaysBetweenOrders !== null && i.daysSinceLastOrder !== null) {
    const late =
      i.daysSinceLastOrder > Math.max(i.avgDaysBetweenOrders * 1.5, i.avgDaysBetweenOrders + 3);
    out.push(
      late
        ? {
            tone: 'warning',
            text: `Está ${plural(i.daysSinceLastOrder, 'dia', 'dias')} sem comprar; costuma comprar a cada ${i.avgDaysBetweenOrders} dias.`,
          }
        : {
            tone: 'info',
            text: `Compra, em média, a cada ${i.avgDaysBetweenOrders} dias (último pedido ${daysAgoText(i.daysSinceLastOrder)}).`,
          },
    );
  }

  if (i.previous30Cents > 0 || i.last30Cents > 0) {
    if (i.previous30Cents === 0) {
      out.push({
        tone: 'info',
        text: `Nos últimos 30 dias comprou ${money(i.last30Cents)}; não houve compras nos 30 dias anteriores.`,
      });
    } else {
      const delta = Math.round(((i.last30Cents - i.previous30Cents) / i.previous30Cents) * 100);
      out.push({
        tone: delta >= 0 ? 'success' : 'warning',
        text: `Compras dos últimos 30 dias: ${money(i.last30Cents)}, ${Math.abs(delta)}% ${delta >= 0 ? 'a mais' : 'a menos'} que nos 30 dias anteriores (${money(i.previous30Cents)}).`,
      });
    }
  }

  if (i.balanceCents > 0) {
    out.push({
      tone: 'warning',
      text: `Deve ${money(i.balanceCents)}, ${pct(i.balanceCents, billed)}% de tudo que já foi cobrado (${money(billed)}).`,
    });
  } else {
    out.push({ tone: 'success', text: 'Não tem nenhum saldo em aberto.' });
  }

  if (i.lastPayment) {
    const days = Math.round(
      (Date.now() - new Date(`${i.lastPayment.date}T12:00:00Z`).getTime()) / 86_400_000,
    );
    out.push({
      tone: i.balanceCents > 0 && days > 60 ? 'warning' : 'info',
      text: `Último pagamento: ${money(i.lastPayment.amountCents)} em ${dateBR(i.lastPayment.date)} (${daysAgoText(days)}).`,
    });
  } else if (i.balanceCents > 0) {
    out.push({ tone: 'warning', text: 'Nenhum pagamento registrado até agora.' });
  }

  const top = i.products[0];
  if (top) {
    out.push({
      tone: 'info',
      text: `Produto mais comprado: ${top.name}, ${qty(top.quantity)} unidades (${pct(top.totalCents, i.purchasedCents)}% do valor comprado).`,
    });
  }
  return out;
}

const ICON: Record<Tone, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertTriangle,
};
const TEXT: Record<Tone, string> = {
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
};

export function CustomerInsightsPanel({ customerId }: { customerId: string }) {
  const { data: i, isPending, error } = useCustomerInsights(customerId);
  const { hidden, money: brl } = useHideValues();

  if (isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <Skeleton key={k} className="h-[98px]" />
        ))}
      </div>
    );
  }
  if (error) return <p className="text-destructive text-sm">{error.message}</p>;

  const billed = i.purchasedCents + i.openingBalanceCents;
  const delta =
    i.previous30Cents > 0
      ? Math.round(((i.last30Cents - i.previous30Cents) / i.previous30Cents) * 100)
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Saldo em aberto"
          value={hidden ? '•••' : brl(i.balanceCents)}
          detail={i.balanceCents > 0 ? 'Valores ainda não pagos' : 'Tudo pago'}
          help="O que este cliente ainda deve hoje: saldo anterior + pedidos − pagamentos. Os pagamentos quitam do pedido mais antigo para o mais novo."
          icon={HandCoins}
          tone={i.balanceCents > 0 ? 'warning' : 'success'}
        />
        <StatCard
          title="Total comprado"
          value={hidden ? '•••' : brl(i.purchasedCents)}
          detail={
            i.firstOrderDate
              ? `${plural(i.orderCount, 'pedido', 'pedidos')} desde ${dateBR(i.firstOrderDate)}`
              : 'Sem pedidos'
          }
          icon={ShoppingBag}
          tone="primary"
        />
        <StatCard
          title="Total pago"
          value={hidden ? '•••' : brl(i.paidCents)}
          detail={`${pct(i.paidCents, billed)}% do total cobrado${i.openingBalanceCents > 0 ? ' (com saldo anterior)' : ''}`}
          icon={CircleDollarSign}
          tone="success"
        />
        <StatCard
          title="Ticket médio"
          value={hidden ? '•••' : brl(i.avgTicketCents)}
          detail={
            i.avgDaysBetweenOrders !== null
              ? `Compra a cada ${i.avgDaysBetweenOrders} dias`
              : 'Por pedido'
          }
          icon={Receipt}
          tone="info"
        />
        <StatCard
          title="Último pedido"
          value={i.daysSinceLastOrder === null ? '—' : daysAgoText(i.daysSinceLastOrder)}
          detail={i.lastOrderDate ? dateBR(i.lastOrderDate) : 'Sem pedidos'}
          icon={CalendarClock}
          tone="info"
        />
        <StatCard
          title="Últimos 30 dias"
          value={brl(i.last30Cents)}
          detail={
            delta === null
              ? 'Sem compras nos 30 dias anteriores'
              : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs 30 dias anteriores`
          }
          icon={delta !== null && delta < 0 ? TrendingDown : TrendingUp}
          tone={delta !== null && delta < 0 ? 'warning' : 'success'}
        />
      </div>

      {i.monthly.length === 0 ? (
        <Card>
          <EmptyState
            icon={ShoppingBag}
            title="Sem movimento ainda"
            description="Os gráficos aparecem assim que o cliente tiver pedidos ou pagamentos."
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Compras e pagamentos por mês</CardTitle>
                <CardDescription>Quanto comprou e quanto pagou em cada mês.</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={i.monthly.map((m) => ({
                      month: m.month,
                      label: monthLabel(m.month),
                      purchased: reais(m.purchasedCents),
                      paid: reais(m.paidCents),
                    }))}
                    margin={{ left: -8, right: 4, top: 8 }}
                    barGap={2}
                  >
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      minTickGap={12}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      width={60}
                      tickFormatter={(v: number) => (hidden ? '••' : `R$ ${v}`)}
                    />
                    <Tooltip
                      cursor={{ fill: '#f3eee3' }}
                      formatter={(v) => brl(Math.round(Number(v) * 100))}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="purchased" name="Comprou" fill={GOLD} radius={[3, 3, 0, 0]} />
                    <Bar dataKey="paid" name="Pagou" fill={GREEN} radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Evolução da dívida</CardTitle>
                <CardDescription>Saldo em aberto ao final de cada mês.</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={i.monthly.map((m) => ({
                      label: monthLabel(m.month),
                      balance: reais(m.balanceCents),
                    }))}
                    margin={{ left: -8, right: 4, top: 8 }}
                  >
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      minTickGap={12}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                      width={60}
                      tickFormatter={(v: number) => (hidden ? '••' : `R$ ${v}`)}
                    />
                    <Tooltip formatter={(v) => brl(Math.round(Number(v) * 100))} />
                    <Area
                      type="monotone"
                      dataKey="balance"
                      name="Saldo em aberto"
                      stroke={DEBT}
                      strokeWidth={2}
                      fill={DEBT_SOFT}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>O que ele mais compra</CardTitle>
                <CardDescription>
                  Valor comprado por produto (sem pedidos cancelados).
                </CardDescription>
              </CardHeader>
              <CardContent
                style={{ height: Math.max(160, Math.min(i.products.length, 8) * 52 + 24) }}
              >
                {i.products.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Nenhum item comprado.</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      layout="vertical"
                      data={i.products.slice(0, 8).map((p) => ({
                        name: p.name,
                        value: reais(p.totalCents),
                        quantity: p.quantity,
                      }))}
                      margin={{ left: 8, right: 16, top: 4 }}
                    >
                      <CartesianGrid horizontal={false} stroke={GRID} />
                      <XAxis
                        type="number"
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                        tickFormatter={(v: number) => (hidden ? '••' : `R$ ${v}`)}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tickLine={false}
                        axisLine={false}
                        fontSize={12}
                        width={130}
                      />
                      <Tooltip
                        cursor={{ fill: '#f3eee3' }}
                        formatter={(v, _n, item) => [
                          `${brl(Math.round(Number(v) * 100))} (${qty(item.payload.quantity)} un.)`,
                          'Comprado',
                        ]}
                      />
                      <Bar dataKey="value" fill={GREEN} radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Resumo</CardTitle>
                <CardDescription>O que os números dizem sobre este cliente.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="flex flex-col gap-3">
                  {readings(i, brl).map((l) => {
                    const Icon = ICON[l.tone];
                    return (
                      <li key={l.text} className="flex items-start gap-2.5 text-sm">
                        <Icon className={cn('mt-0.5 size-4 shrink-0', TEXT[l.tone])} />
                        <span>{l.text}</span>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
