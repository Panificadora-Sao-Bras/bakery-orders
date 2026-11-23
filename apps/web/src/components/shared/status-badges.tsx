import type { PaymentMethod, DeliveryStatus, PaymentStatus } from '@orders/shared';
import { Badge } from '@/components/ui/badge';
import { DELIVERY_STATUS_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/labels';

export function DeliveryBadge({ status }: { status: DeliveryStatus }) {
  const v = status === 'DELIVERED' ? 'success' : status === 'CANCELED' ? 'danger' : 'warning';
  return <Badge variant={v}>{DELIVERY_STATUS_LABEL[status]}</Badge>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return (
    <Badge variant={status === 'PAID' ? 'success' : status === 'PARTIAL' ? 'info' : 'warning'}>
      {PAYMENT_STATUS_LABEL[status]}
    </Badge>
  );
}

export function PaymentMethodBadge({ method }: { method: PaymentMethod }) {
  return (
    <Badge variant={method === 'ON_CREDIT' ? 'info' : 'neutral'}>
      {PAYMENT_METHOD_LABEL[method]}
    </Badge>
  );
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge variant={active ? 'success' : 'neutral'}>{active ? 'Ativo' : 'Inativo'}</Badge>;
}
