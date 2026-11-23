import { createFileRoute, redirect } from '@tanstack/react-router';
import { roleHome } from '@/features/auth/guards';
import { getSession } from '@/features/auth/session';

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    const session = getSession();
    throw redirect({ to: session ? roleHome(session.user.role) : '/login' });
  },
});
