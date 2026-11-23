import { createZodDto } from 'nestjs-zod';
import {
  atualizarEntregaSchema,
  atualizarPagamentoSchema,
  criarPedidoSchema,
  filtrosPedidosSchema,
} from '@pedidos/shared';

export class CriarPedidoDto extends createZodDto(criarPedidoSchema) {}
export class AtualizarEntregaDto extends createZodDto(atualizarEntregaSchema) {}
export class AtualizarPagamentoDto extends createZodDto(atualizarPagamentoSchema) {}
export class FiltrosPedidosDto extends createZodDto(filtrosPedidosSchema) {}
