import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Papel, UsuarioAutenticado } from '@pedidos/shared';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
export const Roles = (...papeis: Papel[]) => SetMetadata(ROLES_KEY, papeis);

export const UsuarioAtual = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<{ usuario: UsuarioAutenticado }>().usuario;
});
