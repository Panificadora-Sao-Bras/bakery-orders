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

/** What each audit-log action means, in plain language. */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  'auth.login': 'Entrou no sistema',
  'auth.login_failed': 'Tentativa de login que falhou',
  'customer.create': 'Cadastrou um cliente',
  'customer.update': 'Alterou dados de um cliente',
  'customer.export': 'Baixou os dados de um cliente (LGPD)',
  'customer.anonymize': 'Anonimizou um cliente (LGPD)',
  'user.create': 'Criou um usuário',
  'user.update': 'Alterou um usuário',
  'order.create': 'Registrou um pedido',
  'order.delivery': 'Alterou a entrega de um pedido',
  'order.payment': 'Alterou o pagamento de um pedido',
  'order.opening_balance': 'Lançou um saldo anterior',
  'payment.create': 'Registrou um pagamento',
  'payment.void': 'Estornou um pagamento',
  'import.commit': 'Importou uma planilha',
  'report.export': 'Baixou a planilha de um cliente',
};
