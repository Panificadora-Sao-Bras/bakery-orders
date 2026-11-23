import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { LoginInput, LoginResposta } from '@pedidos/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login({ login, senha }: LoginInput): Promise<LoginResposta> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { login: login.toLowerCase() },
    });
    const ok = usuario && usuario.ativo && (await argon2.verify(usuario.senhaHash, senha));
    if (!usuario || !ok) throw new UnauthorizedException('Login ou senha inválidos');

    const accessToken = await this.jwt.signAsync({ sub: usuario.id });
    return {
      accessToken,
      usuario: { id: usuario.id, nome: usuario.nome, login: usuario.login, papel: usuario.papel },
    };
  }
}
