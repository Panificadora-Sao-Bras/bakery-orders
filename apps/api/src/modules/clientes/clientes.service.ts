import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Cliente, Prisma } from '@prisma/client';
import type { AtualizarClienteInput, CriarClienteInput } from '@pedidos/shared';
import { PrismaService } from '../../prisma/prisma.service';

const publico = (c: Cliente) => ({
  id: c.id,
  nome: c.nome,
  documento: c.documento,
  telefone: c.telefone,
  endereco: c.endereco,
  observacoes: c.observacoes,
  ativo: c.ativo,
  criadoEm: c.criadoEm.toISOString(),
  atualizadoEm: c.atualizadoEm.toISOString(),
});

const tratar = (e: unknown) => {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
    throw new ConflictException('Já existe um cliente com esse documento');
  }
  throw e;
};

@Injectable()
export class ClientesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(q: string | undefined, incluirInativos: boolean) {
    const termo = q?.trim();
    const digitos = termo?.replace(/\D/g, '');
    const where: Prisma.ClienteWhereInput = {
      ...(incluirInativos ? {} : { ativo: true }),
      ...(termo
        ? {
            OR: [
              { nome: { contains: termo, mode: 'insensitive' } },
              { telefone: { contains: termo, mode: 'insensitive' } },
              ...(digitos ? [{ documento: { contains: digitos } }] : []),
            ],
          }
        : {}),
    };
    const clientes = await this.prisma.cliente.findMany({ where, orderBy: { nome: 'asc' } });
    return clientes.map(publico);
  }

  async buscar(id: string, somenteAtivo: boolean) {
    const c = await this.prisma.cliente.findUnique({ where: { id } });
    if (!c || (somenteAtivo && !c.ativo)) throw new NotFoundException('Cliente não encontrado');
    return publico(c);
  }

  async criar(dto: CriarClienteInput) {
    try {
      const c = await this.prisma.cliente.create({
        data: {
          nome: dto.nome,
          documento: dto.documento ?? null,
          telefone: dto.telefone ?? null,
          endereco: dto.endereco ?? null,
          observacoes: dto.observacoes ?? null,
        },
      });
      return publico(c);
    } catch (e) {
      return tratar(e);
    }
  }

  async atualizar(id: string, dto: AtualizarClienteInput) {
    await this.buscar(id, false);
    try {
      const c = await this.prisma.cliente.update({ where: { id }, data: dto });
      return publico(c);
    } catch (e) {
      return tratar(e);
    }
  }
}
