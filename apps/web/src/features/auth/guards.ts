import { redirect } from '@tanstack/react-router';
import type { Role } from '@orders/shared';
import { getSession } from './session';

export function roleHome(role: Role) {
  return role === 'ADMIN' ? '/admin' : '/deliverer';
}

/** For use in `beforeLoad`: requires login and (optionally) one of the roles. */
export function requireRole(...roles: Role[]) {
  const session = getSession();
  if (!session) throw redirect({ to: '/login' });
  // ADMIN can access everything.
  if (roles.length && session.user.role !== 'ADMIN' && !roles.includes(session.user.role)) {
    throw redirect({ to: roleHome(session.user.role) });
  }
}
