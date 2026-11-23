import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { UsuarioAutenticado } from '@pedidos/shared';
import { Roles, UsuarioAtual } from '../../common/decorators';
import { AtualizarUsuarioDto, CriarUsuarioDto } from './dto/usuarios.dto';
import { UsuariosService } from './usuarios.service';

@Roles('ADMIN')
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  listar(@Query('inativos') inativos?: string) {
    return this.usuarios.listar(inativos === 'true');
  }

  @Get(':id')
  buscar(@Param('id', ParseUUIDPipe) id: string) {
    return this.usuarios.buscar(id);
  }

  @Post()
  criar(@Body() dto: CriarUsuarioDto) {
    return this.usuarios.criar(dto);
  }

  @Patch(':id')
  atualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AtualizarUsuarioDto,
    @UsuarioAtual() solicitante: UsuarioAutenticado,
  ) {
    return this.usuarios.atualizar(id, dto, solicitante.id);
  }
}
