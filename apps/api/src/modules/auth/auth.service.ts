import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { LoginInput, LoginResponse } from '@orders/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login({ login, password }: LoginInput): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({
      where: { login: login.toLowerCase() },
    });
    const ok = user && user.active && (await argon2.verify(user.passwordHash, password));
    if (!user || !ok) throw new UnauthorizedException('Login ou senha inválidos');

    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return {
      accessToken,
      user: { id: user.id, name: user.name, login: user.login, role: user.role },
    };
  }
}
