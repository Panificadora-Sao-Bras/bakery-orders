import type {
  PaymentMethod,
  ReceivedMethod,
  Role,
  DeliveryStatus,
  PaymentStatus,
} from '@orders/shared';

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
  PARTIAL: 'Parcial',
  PAID: 'Pago',
};
/** Methods accepted when receiving money (ON_CREDIT is a way of selling, not of paying). */
export const RECEIVED_METHOD_LABEL: Record<ReceivedMethod, string> = {
  CASH: 'Dinheiro',
  PIX: 'Pix',
  CARD: 'Cartão',
};
export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Administrador',
  DELIVERER: 'Entregador',
};
