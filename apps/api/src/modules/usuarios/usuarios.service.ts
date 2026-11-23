import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Usuario } from '@prisma/client';
import * as argon2 from 'argon2';
import type { AtualizarUsuarioInput, CriarUsuarioInput } from '@pedidos/shared';
import { PrismaService } from '../../prisma/prisma.service';

// Nunca expõe senhaHash.
const publico = (u: Usuario) => ({
  id: u.id,
  nome: u.nome,
  login: u.login,
  papel: u.papel,
  ativo: u.ativo,
  criadoEm: u.criadoEm.toISOString(),
  atualizadoEm: u.atualizadoEm.toISOString(),
});

@Injectable()
export class UsuariosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(incluirInativos: boolean) {
    const usuarios = await this.prisma.usuario.findMany({
      where: incluirInativos ? undefined : { ativo: true },
      orderBy: { nome: 'asc' },
    });
    return usuarios.map(publico);
  }

  async buscar(id: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuário não encontrado');
    return publico(usuario);
  }

  async criar(dto: CriarUsuarioInput) {
    try {
      const usuario = await this.prisma.usuario.create({
        data: {
          nome: dto.nome,
          login: dto.login,
          papel: dto.papel,
          senhaHash: await argon2.hash(dto.senha),
        },
      });
      return publico(usuario);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Já existe um usuário com esse login');
      }
      throw e;
    }
  }

  async atualizar(id: string, dto: AtualizarUsuarioInput, solicitanteId: string) {
    const atual = await this.prisma.usuario.findUnique({ where: { id } });
    if (!atual) throw new NotFoundException('Usuário não encontrado');

    if (id === solicitanteId && (dto.ativo === false || (dto.papel && dto.papel !== 'ADMIN'))) {
      throw new BadRequestException('Você não pode desativar nem rebaixar a si mesmo');
    }

    const { senha, ...resto } = dto;
    const usuario = await this.prisma.usuario.update({
      where: { id },
      data: { ...resto, ...(senha ? { senhaHash: await argon2.hash(senha) } : {}) },
    });
    return publico(usuario);
  }
}
