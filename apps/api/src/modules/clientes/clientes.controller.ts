import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { UsuarioAutenticado } from '@pedidos/shared';
import { Roles, UsuarioAtual } from '../../common/decorators';
import { AtualizarClienteDto, CriarClienteDto } from './dto/clientes.dto';
import { ClientesService } from './clientes.service';

@Controller('clientes')
export class ClientesController {
  constructor(private readonly clientes: ClientesService) {}

  @Get()
  listar(
    @Query('q') q: string | undefined,
    @Query('inativos') inativos: string | undefined,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    // ENTREGADOR só consulta clientes ativos.
    return this.clientes.listar(q, u.papel === 'ADMIN' && inativos === 'true');
  }

  @Get(':id')
  buscar(@Param('id', ParseUUIDPipe) id: string, @UsuarioAtual() u: UsuarioAutenticado) {
    return this.clientes.buscar(id, u.papel !== 'ADMIN');
  }

  @Roles('ADMIN')
  @Post()
  criar(@Body() dto: CriarClienteDto) {
    return this.clientes.criar(dto);
  }

  @Roles('ADMIN')
  @Patch(':id')
  atualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarClienteDto) {
    return this.clientes.atualizar(id, dto);
  }
}
