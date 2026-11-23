import { AlertTriangle, CircleDollarSign, HandCoins, Receipt } from 'lucide-react';
import type { Dashboard } from '@pedidos/shared';
import { StatCard } from '@/components/shared/stat-card';
import { Skeleton } from '@/components/ui/skeleton';
import { brl, plural } from '@/lib/format';

export function ResumoFinanceiro({ dados }: { dados?: Dashboard }) {
  if (!dados) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[98px]" />
        ))}
      </div>
    );
  }
  const t = dados.totais;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        titulo="Faturado"
        valor={brl(t.faturadoCentavos)}
        detalhe={plural(t.qtdPedidos, 'pedido', 'pedidos')}
        icone={Receipt}
        tom="primary"
      />
      <StatCard
        titulo="Recebido"
        valor={brl(t.recebidoCentavos)}
        icone={CircleDollarSign}
        tom="success"
      />
      <StatCard
        titulo="A receber"
        valor={brl(t.aReceberCentavos)}
        icone={HandCoins}
        tom="warning"
      />
      <StatCard
        titulo="Vencido"
        valor={brl(t.vencidoCentavos)}
        detalhe="A prazo, passou do vencimento"
        icone={AlertTriangle}
        tom={t.vencidoCentavos > 0 ? 'danger' : 'info'}
      />
    </div>
  );
}
