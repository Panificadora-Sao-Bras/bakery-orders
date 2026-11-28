import { useState } from 'react';
import { CircleDollarSign, HandCoins, Receipt, Users } from 'lucide-react';
import type { Dashboard } from '@orders/shared';
import { StatCard } from '@/components/shared/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { plural } from '@/lib/format';
import { useHideValues } from './privacy';
import type { PeriodFilter } from './queries';
import { ReceivablesDialog, type ReceivablesMode } from './receivables-dialog';

/** The "A receber" and "Clientes em débito" cards open the list of customers with open balance. */
export function FinancialSummary({ input, filter }: { input?: Dashboard; filter: PeriodFilter }) {
  const [mode, setMode] = useState<ReceivablesMode | null>(null);
  const { money: brl } = useHideValues();
  if (!input) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[98px]" />
        ))}
      </div>
    );
  }
  const t = input.totals;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Faturado"
          value={brl(t.invoicedCents)}
          detail={plural(t.orderCount, 'pedido', 'pedidos')}
          help="Tudo que foi vendido no período, pago ou não."
          icon={Receipt}
          tone="primary"
        />
        <StatCard
          title="Recebido"
          value={brl(t.receivedCents)}
          detail="Pagamentos recebidos no período"
          help="Dinheiro que entrou no período, de qualquer pedido, inclusive dívidas antigas."
          icon={CircleDollarSign}
          tone="success"
        />
        <StatCard
          title="A receber"
          value={brl(t.receivableCents)}
          detail="Saldo em aberto hoje"
          help="O que os clientes ainda devem: saldo anterior + tudo que foi vendido − tudo que foi pago. Não depende do período."
          icon={HandCoins}
          tone="warning"
          onClick={() => setMode('receivable')}
          actionHint="Ver clientes"
        />
        <StatCard
          title="Clientes em débito"
          value={String(t.debtorCount)}
          detail={`${t.debtorCount === 1 ? 'Cliente com saldo em aberto' : 'Clientes com saldo em aberto'} · ${t.upToDateCount} em dia`}
          help={
            'Quantos clientes têm saldo devedor maior que zero hoje. "Em dia" são os clientes ativos que não devem nada hoje (inclui os que ainda não fizeram pedido).'
          }
          icon={Users}
          tone={t.debtorCount > 0 ? 'warning' : 'success'}
          onClick={() => setMode('receivable')}
          actionHint="Ver clientes"
        />
      </div>
      <ReceivablesDialog
        mode={mode}
        customerIds={filter.customerIds}
        onClose={() => setMode(null)}
      />
    </>
  );
}
