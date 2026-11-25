import { Injectable, Logger, OnApplicationBootstrap, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import type { LoginInput, LoginResponse } from '@orders/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

/** Passwords that ship with the project (.env.example / seed): never acceptable in use. */
const DEFAULT_PASSWORDS = ['admin123'];

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
  ) {}

  /** Loud warning at startup if someone still uses a default password (does not block anything). */
  async onApplicationBootstrap() {
    try {
      const users = await this.prisma.user.findMany({
        where: { active: true },
        select: { login: true, passwordHash: true },
      });
      for (const u of users) {
        for (const pwd of DEFAULT_PASSWORDS) {
          if (await argon2.verify(u.passwordHash, pwd)) {
            this.logger.warn(
              `ATENCAO: o usuario "${u.login}" ainda usa uma senha padrao do projeto. Troque-a agora.`,
            );
          }
        }
      }
    } catch {
      // The database may be unreachable at boot; the health check reports that.
    }
  }

  async login({ login, password }: LoginInput): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({
      where: { login: login.toLowerCase() },
    });
    const ok = user && user.active && (await argon2.verify(user.passwordHash, password));
    if (!user || !ok) {
      await this.audit.log({ userLogin: login, action: 'auth.login_failed' });
      throw new UnauthorizedException('Login ou senha inválidos');
    }
    await this.audit.log({ user, action: 'auth.login' });

    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return {
      accessToken,
      user: { id: user.id, name: user.name, login: user.login, role: user.role },
    };
  }
}
