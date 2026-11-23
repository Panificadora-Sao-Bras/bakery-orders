import { z } from 'zod';
import { FormaPagamentoEnum, StatusEntregaEnum, StatusPagamentoEnum } from '../enums';
import { centavos, dataISO, textoOpcional } from './comum';

export const itemPedidoInputSchema = z.object({
  produtoId: z.string().uuid(),
  quantidade: z.number().int('Quantidade inteira').positive('Mínimo 1').max(100000),
});
export type ItemPedidoInput = z.infer<typeof itemPedidoInputSchema>;

/**
 * Preços e total NÃO vêm do cliente: o backend copia o preço vigente de cada
 * produto e calcula o total.
 */
export const criarPedidoSchema = z
  .object({
    id: z.string().uuid().optional(), // UUID gerado no cliente (opcional)
    clienteId: z.string().uuid('Selecione o cliente'),
    dataEntrega: dataISO,
    formaPagamento: FormaPagamentoEnum,
    dataVencimento: dataISO.nullish(), // só A_PRAZO
    observacoes: textoOpcional(500),
    entregue: z.boolean().default(false), // já nasce ENTREGUE
    pago: z.boolean().default(false), // já nasce PAGO (só à vista)
    itens: z.array(itemPedidoInputSchema).min(1, 'Adicione ao menos um item'),
  })
  .superRefine((v, ctx) => {
    if (v.formaPagamento === 'A_PRAZO') {
      if (!v.dataVencimento) {
        ctx.addIssue({ code: 'custom', path: ['dataVencimento'], message: 'Informe o vencimento' });
      } else if (v.dataVencimento < v.dataEntrega) {
        ctx.addIssue({
          code: 'custom',
          path: ['dataVencimento'],
          message: 'Vencimento não pode ser antes da entrega',
        });
      }
      if (v.pago) {
        ctx.addIssue({ code: 'custom', path: ['pago'], message: 'Pedido a prazo nasce pendente' });
      }
    } else if (v.dataVencimento) {
      ctx.addIssue({
        code: 'custom',
        path: ['dataVencimento'],
        message: 'Vencimento só vale para pagamento a prazo',
      });
    }
    const ids = v.itens.map((i) => i.produtoId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['itens'], message: 'Produto repetido nos itens' });
    }
  });
export type CriarPedidoInput = z.infer<typeof criarPedidoSchema>;
export type CriarPedidoForm = z.input<typeof criarPedidoSchema>;

export const atualizarEntregaSchema = z.object({ statusEntrega: StatusEntregaEnum });
export type AtualizarEntregaInput = z.infer<typeof atualizarEntregaSchema>;

export const atualizarPagamentoSchema = z.object({ statusPagamento: StatusPagamentoEnum });
export type AtualizarPagamentoInput = z.infer<typeof atualizarPagamentoSchema>;

export const filtrosPedidosSchema = z.object({
  clienteId: z.string().uuid().optional(),
  statusEntrega: StatusEntregaEnum.optional(),
  statusPagamento: StatusPagamentoEnum.optional(),
  formaPagamento: FormaPagamentoEnum.optional(),
  de: dataISO.optional(), // dataEntrega >=
  ate: dataISO.optional(), // dataEntrega <=
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type FiltrosPedidos = z.infer<typeof filtrosPedidosSchema>;

export const pedidoItemSchema = z.object({
  id: z.string().uuid(),
  produtoId: z.string().uuid(),
  produtoNome: z.string(),
  unidade: z.string(),
  quantidade: z.number().int(),
  precoUnitarioCentavos: centavos,
  subtotalCentavos: centavos,
});
export type PedidoItem = z.infer<typeof pedidoItemSchema>;

const pedidoBase = z.object({
  id: z.string().uuid(),
  cliente: z.object({ id: z.string().uuid(), nome: z.string() }),
  criadoPor: z.object({ id: z.string().uuid(), nome: z.string() }),
  dataEntrega: dataISO,
  statusEntrega: StatusEntregaEnum,
  statusPagamento: StatusPagamentoEnum,
  formaPagamento: FormaPagamentoEnum,
  dataVencimento: dataISO.nullable(),
  pagoEm: z.string().nullable(),
  totalCentavos: centavos,
  observacoes: z.string().nullable(),
  criadoEm: z.string(),
});

export const pedidoSchema = pedidoBase.extend({ itens: z.array(pedidoItemSchema) });
export type Pedido = z.infer<typeof pedidoSchema>;

export const pedidoResumoSchema = pedidoBase.extend({ qtdItens: z.number().int() });
export type PedidoResumo = z.infer<typeof pedidoResumoSchema>;

export const paginaPedidosSchema = z.object({
  itens: z.array(pedidoResumoSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type PaginaPedidos = z.infer<typeof paginaPedidosSchema>;
