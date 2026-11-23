import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AtualizarEntregaInput,
  AtualizarPagamentoInput,
  CriarPedidoInput,
  FiltrosPedidos,
  UsuarioAutenticado,
} from '@pedidos/shared';
import { deData, paraData } from '../../common/datas';
import { PrismaService } from '../../prisma/prisma.service';

const incluirResumo = {
  cliente: { select: { id: true, nome: true } },
  criadoPor: { select: { id: true, nome: true } },
} satisfies Prisma.PedidoInclude;

const incluirCompleto = {
  ...incluirResumo,
  itens: { include: { produto: { select: { nome: true, unidade: true } } } },
} satisfies Prisma.PedidoInclude;

type PedidoResumoDb = Prisma.PedidoGetPayload<{ include: typeof incluirResumo }>;
type PedidoCompletoDb = Prisma.PedidoGetPayload<{ include: typeof incluirCompleto }>;

const base = (p: PedidoResumoDb) => ({
  id: p.id,
  cliente: p.cliente,
  criadoPor: p.criadoPor,
  dataEntrega: deData(p.dataEntrega),
  statusEntrega: p.statusEntrega,
  statusPagamento: p.statusPagamento,
  formaPagamento: p.formaPagamento,
  dataVencimento: p.dataVencimento ? deData(p.dataVencimento) : null,
  pagoEm: p.pagoEm ? p.pagoEm.toISOString() : null,
  totalCentavos: p.totalCentavos,
  observacoes: p.observacoes,
  criadoEm: p.criadoEm.toISOString(),
});

const completo = (p: PedidoCompletoDb) => ({
  ...base(p),
  itens: p.itens.map((i) => ({
    id: i.id,
    produtoId: i.produtoId,
    produtoNome: i.produto.nome,
    unidade: i.produto.unidade,
    quantidade: i.quantidade,
    precoUnitarioCentavos: i.precoUnitarioCentavos,
    subtotalCentavos: i.quantidade * i.precoUnitarioCentavos,
  })),
});

@Injectable()
export class PedidosService {
  constructor(private readonly prisma: PrismaService) {}

  async criar(dto: CriarPedidoInput, usuario: UsuarioAutenticado) {
    if (dto.id && (await this.prisma.pedido.findUnique({ where: { id: dto.id } }))) {
      throw new ConflictException('Pedido já registrado');
    }

    const cliente = await this.prisma.cliente.findUnique({ where: { id: dto.clienteId } });
    if (!cliente) throw new BadRequestException('Cliente não encontrado');
    if (!cliente.ativo) throw new BadRequestException('Cliente inativo');

    const ids = dto.itens.map((i) => i.produtoId);
    const produtos = await this.prisma.produto.findMany({ where: { id: { in: ids } } });
    const porId = new Map(produtos.map((p) => [p.id, p]));
    for (const item of dto.itens) {
      const p = porId.get(item.produtoId);
      if (!p) throw new BadRequestException('Produto não encontrado');
      if (!p.ativo) throw new BadRequestException(`Produto inativo: ${p.nome}`);
    }

    // Preço vigente copiado agora; total calculado aqui (nunca vem do cliente).
    const itens = dto.itens.map((i) => ({
      produtoId: i.produtoId,
      quantidade: i.quantidade,
      precoUnitarioCentavos: porId.get(i.produtoId)!.precoAtualCentavos,
    }));
    const totalCentavos = itens.reduce((s, i) => s + i.quantidade * i.precoUnitarioCentavos, 0);

    try {
      const pedido = await this.prisma.$transaction((tx) =>
        tx.pedido.create({
          data: {
            ...(dto.id ? { id: dto.id } : {}),
            clienteId: dto.clienteId,
            criadoPorId: usuario.id,
            dataEntrega: paraData(dto.dataEntrega),
            formaPagamento: dto.formaPagamento,
            dataVencimento: dto.dataVencimento ? paraData(dto.dataVencimento) : null,
            statusEntrega: dto.entregue ? 'ENTREGUE' : 'PENDENTE',
            statusPagamento: dto.pago ? 'PAGO' : 'PENDENTE',
            pagoEm: dto.pago ? new Date() : null,
            totalCentavos,
            observacoes: dto.observacoes ?? null,
            itens: { create: itens },
          },
          include: incluirCompleto,
        }),
      );
      return completo(pedido);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Pedido já registrado');
      }
      throw e;
    }
  }

  async listar(f: FiltrosPedidos, usuario: UsuarioAutenticado) {
    const where: Prisma.PedidoWhereInput = {
      ...(usuario.papel === 'ADMIN' ? {} : { criadoPorId: usuario.id }),
      ...(f.clienteId ? { clienteId: f.clienteId } : {}),
      ...(f.statusEntrega ? { statusEntrega: f.statusEntrega } : {}),
      ...(f.statusPagamento ? { statusPagamento: f.statusPagamento } : {}),
      ...(f.formaPagamento ? { formaPagamento: f.formaPagamento } : {}),
      ...(f.de || f.ate
        ? {
            dataEntrega: {
              ...(f.de ? { gte: paraData(f.de) } : {}),
              ...(f.ate ? { lte: paraData(f.ate) } : {}),
            },
          }
        : {}),
    };
    const [total, pedidos] = await this.prisma.$transaction([
      this.prisma.pedido.count({ where }),
      this.prisma.pedido.findMany({
        where,
        orderBy: [{ dataEntrega: 'desc' }, { criadoEm: 'desc' }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        include: { ...incluirResumo, _count: { select: { itens: true } } },
      }),
    ]);
    return {
      itens: pedidos.map((p) => ({ ...base(p), qtdItens: p._count.itens })),
      total,
      page: f.page,
      pageSize: f.pageSize,
    };
  }

  private async carregar(id: string, usuario?: UsuarioAutenticado) {
    const p = await this.prisma.pedido.findUnique({ where: { id }, include: incluirCompleto });
    // ENTREGADOR só enxerga os próprios: para os demais, 404.
    if (!p || (usuario && usuario.papel !== 'ADMIN' && p.criadoPorId !== usuario.id)) {
      throw new NotFoundException('Pedido não encontrado');
    }
    return p;
  }

  async buscar(id: string, usuario: UsuarioAutenticado) {
    return completo(await this.carregar(id, usuario));
  }

  async atualizarEntrega(id: string, dto: AtualizarEntregaInput) {
    const p = await this.carregar(id);
    if (p.statusEntrega === 'CANCELADO') {
      throw new BadRequestException('Pedido cancelado não pode ser alterado');
    }
    if (dto.statusEntrega === 'CANCELADO' && p.statusPagamento === 'PAGO') {
      throw new BadRequestException(
        'Pedido já pago: desfaça o pagamento (estorno manual) antes de cancelar',
      );
    }
    const atualizado = await this.prisma.pedido.update({
      where: { id },
      data: { statusEntrega: dto.statusEntrega },
      include: incluirCompleto,
    });
    return completo(atualizado);
  }

  async atualizarPagamento(id: string, dto: AtualizarPagamentoInput) {
    const p = await this.carregar(id);
    if (p.statusEntrega === 'CANCELADO') {
      throw new BadRequestException('Pedido cancelado não pode mudar o pagamento');
    }
    const pago = dto.statusPagamento === 'PAGO';
    const atualizado = await this.prisma.pedido.update({
      where: { id },
      data: {
        statusPagamento: dto.statusPagamento,
        // Mantém o pagoEm original se já estava pago.
        pagoEm: pago ? (p.pagoEm ?? new Date()) : null,
      },
      include: incluirCompleto,
    });
    return completo(atualizado);
  }
}
