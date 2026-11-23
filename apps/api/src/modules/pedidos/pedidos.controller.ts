import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { UsuarioAutenticado } from '@pedidos/shared';
import { Roles, UsuarioAtual } from '../../common/decorators';
import {
  AtualizarEntregaDto,
  AtualizarPagamentoDto,
  CriarPedidoDto,
  FiltrosPedidosDto,
} from './dto/pedidos.dto';
import { PedidosService } from './pedidos.service';

@Controller('pedidos')
export class PedidosController {
  constructor(private readonly pedidos: PedidosService) {}

  @Post()
  criar(@Body() dto: CriarPedidoDto, @UsuarioAtual() u: UsuarioAutenticado) {
    return this.pedidos.criar(dto, u);
  }

  @Get()
  listar(@Query() filtros: FiltrosPedidosDto, @UsuarioAtual() u: UsuarioAutenticado) {
    return this.pedidos.listar(filtros, u);
  }

  @Get(':id')
  buscar(@Param('id', ParseUUIDPipe) id: string, @UsuarioAtual() u: UsuarioAutenticado) {
    return this.pedidos.buscar(id, u);
  }

  @Roles('ADMIN')
  @Patch(':id/entrega')
  entrega(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarEntregaDto) {
    return this.pedidos.atualizarEntrega(id, dto);
  }

  @Roles('ADMIN')
  @Patch(':id/pagamento')
  pagamento(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarPagamentoDto) {
    return this.pedidos.atualizarPagamento(id, dto);
  }
}
