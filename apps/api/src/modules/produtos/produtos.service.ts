import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Produto } from '@prisma/client';
import type { AlterarPrecoInput, AtualizarProdutoInput, CriarProdutoInput } from '@pedidos/shared';
import { PrismaService } from '../../prisma/prisma.service';

const publico = (p: Produto) => ({
  id: p.id,
  nome: p.nome,
  descricao: p.descricao,
  unidade: p.unidade,
  precoAtualCentavos: p.precoAtualCentavos,
  ativo: p.ativo,
  criadoEm: p.criadoEm.toISOString(),
  atualizadoEm: p.atualizadoEm.toISOString(),
});

const conflitoNome = (e: unknown) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('Já existe um produto com esse nome');
  }
  throw e;
};

@Injectable()
export class ProdutosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(incluirInativos: boolean) {
    const produtos = await this.prisma.produto.findMany({
      where: incluirInativos ? undefined : { ativo: true },
      orderBy: { nome: 'asc' },
    });
    return produtos.map(publico);
  }

  async buscar(id: string, somenteAtivo: boolean) {
    const p = await this.prisma.produto.findUnique({ where: { id } });
    if (!p || (somenteAtivo && !p.ativo)) throw new NotFoundException('Produto não encontrado');
    return publico(p);
  }

  async historico(id: string) {
    await this.buscar(id, false);
    const precos = await this.prisma.produtoPreco.findMany({
      where: { produtoId: id },
      orderBy: { vigenteDesde: 'desc' },
      include: { alteradoPor: { select: { id: true, nome: true } } },
    });
    return precos.map((p) => ({
      id: p.id,
      produtoId: p.produtoId,
      precoCentavos: p.precoCentavos,
      vigenteDesde: p.vigenteDesde.toISOString(),
      alteradoPor: p.alteradoPor,
    }));
  }

  async criar(dto: CriarProdutoInput, usuarioId: string) {
    try {
      // Produto + primeiro preço do histórico na mesma transação.
      const produto = await this.prisma.$transaction(async (tx) => {
        const criado = await tx.produto.create({
          data: {
            nome: dto.nome,
            descricao: dto.descricao ?? null,
            unidade: dto.unidade,
            precoAtualCentavos: dto.precoCentavos,
          },
        });
        await tx.produtoPreco.create({
          data: {
            produtoId: criado.id,
            precoCentavos: dto.precoCentavos,
            alteradoPorId: usuarioId,
          },
        });
        return criado;
      });
      return publico(produto);
    } catch (e) {
      return conflitoNome(e);
    }
  }

  async atualizar(id: string, dto: AtualizarProdutoInput) {
    await this.buscar(id, false);
    try {
      const p = await this.prisma.produto.update({ where: { id }, data: dto });
      return publico(p);
    } catch (e) {
      return conflitoNome(e);
    }
  }

  async alterarPreco(id: string, dto: AlterarPrecoInput, usuarioId: string) {
    await this.buscar(id, false);
    // Só inserção em produto_precos + cópia em produtos, atômico.
    const produto = await this.prisma.$transaction(async (tx) => {
      await tx.produtoPreco.create({
        data: { produtoId: id, precoCentavos: dto.precoCentavos, alteradoPorId: usuarioId },
      });
      return tx.produto.update({
        where: { id },
        data: { precoAtualCentavos: dto.precoCentavos },
      });
    });
    return publico(produto);
  }
}
