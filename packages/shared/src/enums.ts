import { z } from 'zod';

// Valores idênticos aos enums de apps/api/prisma/schema.prisma.

export const PapelEnum = z.enum(['ADMIN', 'ENTREGADOR']);
export type Papel = z.infer<typeof PapelEnum>;
export const Papel = PapelEnum.enum;

export const StatusEntregaEnum = z.enum(['PENDENTE', 'ENTREGUE', 'CANCELADO']);
export type StatusEntrega = z.infer<typeof StatusEntregaEnum>;
export const StatusEntrega = StatusEntregaEnum.enum;

export const StatusPagamentoEnum = z.enum(['PENDENTE', 'PAGO']);
export type StatusPagamento = z.infer<typeof StatusPagamentoEnum>;
export const StatusPagamento = StatusPagamentoEnum.enum;

export const FormaPagamentoEnum = z.enum(['DINHEIRO', 'PIX', 'CARTAO', 'A_PRAZO']);
export type FormaPagamento = z.infer<typeof FormaPagamentoEnum>;
export const FormaPagamento = FormaPagamentoEnum.enum;
