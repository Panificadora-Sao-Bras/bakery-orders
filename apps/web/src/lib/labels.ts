import type { FormaPagamento, Papel, StatusEntrega, StatusPagamento } from '@pedidos/shared';

export const FORMA_LABEL: Record<FormaPagamento, string> = {
  DINHEIRO: 'Dinheiro',
  PIX: 'Pix',
  CARTAO: 'Cartão',
  A_PRAZO: 'A prazo',
};
export const ENTREGA_LABEL: Record<StatusEntrega, string> = {
  PENDENTE: 'Pendente',
  ENTREGUE: 'Entregue',
  CANCELADO: 'Cancelado',
};
export const PAGAMENTO_LABEL: Record<StatusPagamento, string> = {
  PENDENTE: 'Pendente',
  PAGO: 'Pago',
};
export const PAPEL_LABEL: Record<Papel, string> = {
  ADMIN: 'Administrador',
  ENTREGADOR: 'Entregador',
};
