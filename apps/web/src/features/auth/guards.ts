import { redirect } from '@tanstack/react-router';
import type { Papel } from '@pedidos/shared';
import { getSessao } from './session';

export function destinoPorPapel(papel: Papel) {
  return papel === 'ADMIN' ? '/admin' : '/entregador';
}

/** Para uso em `beforeLoad`: exige login e (opcionalmente) um dos papéis. */
export function exigirPapel(...papeis: Papel[]) {
  const sessao = getSessao();
  if (!sessao) throw redirect({ to: '/login' });
  // ADMIN acessa tudo.
  if (papeis.length && sessao.usuario.papel !== 'ADMIN' && !papeis.includes(sessao.usuario.papel)) {
    throw redirect({ to: destinoPorPapel(sessao.usuario.papel) });
  }
}
