import { AlertTriangle, CircleDollarSign, HandCoins, Receipt } from 'lucide-react';
import type { Dashboard } from '@orders/shared';
import { StatCard } from '@/components/shared/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { brl, plural } from '@/lib/format';

export function FinancialSummary({ input }: { input?: Dashboard }) {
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
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Faturado"
        value={brl(t.invoicedCents)}
        detail={plural(t.orderCount, 'pedido', 'pedidos')}
        icon={Receipt}
        tone="primary"
      />
      <StatCard
        title="Recebido"
        value={brl(t.receivedCents)}
        icon={CircleDollarSign}
        tone="success"
      />
      <StatCard title="A receber" value={brl(t.receivableCents)} icon={HandCoins} tone="warning" />
      <StatCard
        title="Vencido"
        value={brl(t.overdueCents)}
        detail="A prazo, passou do vencimento"
        icon={AlertTriangle}
        tone={t.overdueCents > 0 ? 'danger' : 'info'}
      />
    </div>
  );
}
