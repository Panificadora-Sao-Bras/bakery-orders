import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import * as argon2 from 'argon2';
import type { CreateUserInput, UpdateUserInput } from '@orders/shared';
import { PrismaService } from '../../prisma/prisma.service';

// The seed admin is the system's guaranteed administrator: never demoted or deactivated.
const isProtected = (login: string) => login === (process.env.SEED_ADMIN_LOGIN ?? 'admin');

// Never exposes passwordHash.
const toPublic = (u: User) => ({
  id: u.id,
  name: u.name,
  login: u.login,
  role: u.role,
  active: u.active,
  protected: isProtected(u.login),
  createdAt: u.createdAt.toISOString(),
  updatedAt: u.updatedAt.toISOString(),
});

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(includeInactive: boolean) {
    const users = await this.prisma.user.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: { name: 'asc' },
    });
    return users.map(toPublic);
  }

  async find(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    return toPublic(user);
  }

  async create(dto: CreateUserInput) {
    try {
      const user = await this.prisma.user.create({
        data: {
          name: dto.name,
          login: dto.login,
          role: dto.role,
          passwordHash: await argon2.hash(dto.password),
        },
      });
      return toPublic(user);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Já existe um usuário com esse login');
      }
      throw e;
    }
  }

  async update(id: string, dto: UpdateUserInput, requesterId: string) {
    const current = await this.prisma.user.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Usuário não encontrado');

    if (id === requesterId && (dto.active === false || (dto.role && dto.role !== 'ADMIN'))) {
      throw new BadRequestException('Você não pode desativar nem rebaixar a si mesmo');
    }

    if (
      isProtected(current.login) &&
      (dto.active === false || (dto.role && dto.role !== 'ADMIN'))
    ) {
      throw new BadRequestException(
        'O administrador principal não pode ser rebaixado nem desativado',
      );
    }

    const { password, ...rest } = dto;
    const user = await this.prisma.user.update({
      where: { id },
      data: { ...rest, ...(password ? { passwordHash: await argon2.hash(password) } : {}) },
    });
    return toPublic(user);
  }
}
