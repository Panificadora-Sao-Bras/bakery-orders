import { z } from 'zod';
import { FormaPagamentoEnum } from '../enums';
import { centavos, dataISO } from './comum';

/** Query string: clienteIds é lista separada por vírgula (vazio = todos). */
export const filtrosRelatorioSchema = z.object({
  de: dataISO,
  ate: dataISO,
  clienteIds: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter(Boolean) : []))
    .pipe(z.array(z.string().uuid())),
});
export type FiltrosRelatorio = z.infer<typeof filtrosRelatorioSchema>;

/**
 * Definições (pedidos CANCELADOS ficam de fora de tudo):
 * - faturado   = soma dos totais dos pedidos com dataEntrega no período
 * - recebido   = parte do faturado com statusPagamento PAGO
 * - aReceber   = faturado - recebido
 * - vencido    = A_PRAZO pendente com dataVencimento anterior a hoje (Maceio)
 */
export const dashboardSchema = z.object({
  periodo: z.object({ de: dataISO, ate: dataISO }),
  totais: z.object({
    faturadoCentavos: centavos,
    recebidoCentavos: centavos,
    aReceberCentavos: centavos,
    vencidoCentavos: centavos,
    qtdPedidos: z.number().int(),
  }),
  porDia: z.array(
    z.object({ data: dataISO, faturadoCentavos: centavos, recebidoCentavos: centavos }),
  ),
  porFormaPagamento: z.array(
    z.object({ forma: FormaPagamentoEnum, totalCentavos: centavos, qtd: z.number().int() }),
  ),
  topClientes: z.array(
    z.object({
      clienteId: z.string().uuid(),
      nome: z.string(),
      faturadoCentavos: centavos,
      aReceberCentavos: centavos,
    }),
  ),
});
export type Dashboard = z.infer<typeof dashboardSchema>;
