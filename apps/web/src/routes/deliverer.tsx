import { Outlet, createFileRoute } from '@tanstack/react-router';
import { DelivererShell } from '@/components/layout/deliverer-shell';
import { requireRole } from '@/features/auth/guards';

export const Route = createFileRoute('/deliverer')({
  beforeLoad: () => requireRole('DELIVERER'),
  component: () => (
    <DelivererShell>
      <Outlet />
    </DelivererShell>
  ),
});
