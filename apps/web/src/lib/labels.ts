import type { PaymentMethod, Role, DeliveryStatus, PaymentStatus } from '@orders/shared';

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Dinheiro',
  PIX: 'Pix',
  CARD: 'Cartão',
  ON_CREDIT: 'A prazo',
};
export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  PENDING: 'Pendente',
  DELIVERED: 'Entregue',
  CANCELED: 'Cancelado',
};
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  PENDING: 'Pendente',
  PAID: 'Pago',
};
export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrador',
  DELIVERER: 'Entregador',
};
