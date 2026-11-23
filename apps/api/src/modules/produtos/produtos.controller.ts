import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import type { UsuarioAutenticado } from '@pedidos/shared';
import { Roles, UsuarioAtual } from '../../common/decorators';
import { AlterarPrecoDto, AtualizarProdutoDto, CriarProdutoDto } from './dto/produtos.dto';
import { ProdutosService } from './produtos.service';

@Controller('produtos')
export class ProdutosController {
  constructor(private readonly produtos: ProdutosService) {}

  @Get()
  listar(@Query('inativos') inativos: string | undefined, @UsuarioAtual() u: UsuarioAutenticado) {
    // ENTREGADOR só enxerga produtos ativos.
    return this.produtos.listar(u.papel === 'ADMIN' && inativos === 'true');
  }

  @Get(':id')
  buscar(@Param('id', ParseUUIDPipe) id: string, @UsuarioAtual() u: UsuarioAutenticado) {
    return this.produtos.buscar(id, u.papel !== 'ADMIN');
  }

  @Roles('ADMIN')
  @Get(':id/precos')
  historico(@Param('id', ParseUUIDPipe) id: string) {
    return this.produtos.historico(id);
  }

  @Roles('ADMIN')
  @Post()
  criar(@Body() dto: CriarProdutoDto, @UsuarioAtual() u: UsuarioAutenticado) {
    return this.produtos.criar(dto, u.id);
  }

  @Roles('ADMIN')
  @Patch(':id')
  atualizar(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AtualizarProdutoDto) {
    return this.produtos.atualizar(id, dto);
  }

  @Roles('ADMIN')
  @Post(':id/precos')
  alterarPreco(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AlterarPrecoDto,
    @UsuarioAtual() u: UsuarioAutenticado,
  ) {
    return this.produtos.alterarPreco(id, dto, u.id);
  }
}
