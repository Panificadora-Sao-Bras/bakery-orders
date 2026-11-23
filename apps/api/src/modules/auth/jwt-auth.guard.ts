import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { UsuarioAutenticado } from '@pedidos/shared';
import { IS_PUBLIC_KEY } from '../../common/decorators';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const publica = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (publica) return true;

    const req = context.switchToHttp().getRequest<Request & { usuario?: UsuarioAutenticado }>();
    const [tipo, token] = req.headers.authorization?.split(' ') ?? [];
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Token ausente');

    let sub: string;
    try {
      ({ sub } = await this.jwt.verifyAsync<{ sub: string }>(token));
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }

    // Consulta o banco a cada requisição: usuário desativado perde acesso na hora
    // e mudanças de papel valem imediatamente.
    const usuario = await this.prisma.usuario.findUnique({ where: { id: sub } });
    if (!usuario || !usuario.ativo) throw new UnauthorizedException('Usuário inativo');

    req.usuario = {
      id: usuario.id,
      nome: usuario.nome,
      login: usuario.login,
      papel: usuario.papel,
    };
    return true;
  }
}
