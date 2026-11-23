import type { FormaPagamento, StatusEntrega, StatusPagamento } from '@pedidos/shared';
import { Badge } from '@/components/ui/badge';
import { ENTREGA_LABEL, FORMA_LABEL, PAGAMENTO_LABEL } from '@/lib/labels';

export function EntregaBadge({ status }: { status: StatusEntrega }) {
  const v = status === 'ENTREGUE' ? 'success' : status === 'CANCELADO' ? 'danger' : 'warning';
  return <Badge variant={v}>{ENTREGA_LABEL[status]}</Badge>;
}

export function PagamentoBadge({ status }: { status: StatusPagamento }) {
  return (
    <Badge variant={status === 'PAGO' ? 'success' : 'warning'}>{PAGAMENTO_LABEL[status]}</Badge>
  );
}

export function FormaBadge({ forma }: { forma: FormaPagamento }) {
  return <Badge variant={forma === 'A_PRAZO' ? 'info' : 'neutral'}>{FORMA_LABEL[forma]}</Badge>;
}

export function AtivoBadge({ ativo }: { ativo: boolean }) {
  return <Badge variant={ativo ? 'success' : 'neutral'}>{ativo ? 'Ativo' : 'Inativo'}</Badge>;
}
