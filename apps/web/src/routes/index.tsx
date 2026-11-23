import { createFileRoute, redirect } from '@tanstack/react-router';
import { destinoPorPapel } from '@/features/auth/guards';
import { getSessao } from '@/features/auth/session';

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    const sessao = getSessao();
    throw redirect({ to: sessao ? destinoPorPapel(sessao.usuario.papel) : '/login' });
  },
});
