import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Papel, UsuarioAutenticado } from '@pedidos/shared';
import { IS_PUBLIC_KEY, ROLES_KEY } from '../../common/decorators';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const alvos = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, alvos)) return true;

    const papeis = this.reflector.getAllAndOverride<Papel[] | undefined>(ROLES_KEY, alvos);
    if (!papeis || papeis.length === 0) return true; // basta estar autenticado

    const { usuario } = context.switchToHttp().getRequest<{ usuario?: UsuarioAutenticado }>();
    // ADMIN acessa tudo.
    if (usuario && (usuario.papel === 'ADMIN' || papeis.includes(usuario.papel))) return true;
    throw new ForbiddenException('Sem permissão');
  }
}
