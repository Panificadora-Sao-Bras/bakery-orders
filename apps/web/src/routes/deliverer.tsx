import { Outlet, createFileRoute } from '@tanstack/react-router';
import { EntregadorShell } from '@/components/layout/entregador-shell';
import { exigirPapel } from '@/features/auth/guards';

export const Route = createFileRoute('/entregador')({
  beforeLoad: () => exigirPapel('ENTREGADOR'),
  component: () => (
    <EntregadorShell>
      <Outlet />
    </EntregadorShell>
  ),
});
