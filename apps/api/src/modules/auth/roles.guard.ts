import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser, Role } from '@orders/shared';
import { IS_PUBLIC_KEY, ROLES_KEY } from '../../common/decorators';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) return true;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (!roles || roles.length === 0) return true; // being authenticated is enough

    const { user } = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    // ADMIN can access everything.
    if (user && (user.role === 'ADMIN' || roles.includes(user.role))) return true;
    throw new ForbiddenException('Sem permissão');
  }
}
