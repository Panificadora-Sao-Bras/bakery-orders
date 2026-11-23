import { Outlet, createFileRoute } from '@tanstack/react-router';
import { BarChart3, ClipboardList, LayoutDashboard, Package, UserCog, Users } from 'lucide-react';
import { AppShell, type NavSection } from '@/components/layout/app-shell';
import { requireRole } from '@/features/auth/guards';

export const Route = createFileRoute('/admin')({
  beforeLoad: () => requireRole('ADMIN'),
  component: AdminLayout,
});

const SECTIONS: NavSection[] = [
  {
    title: 'Operação',
    items: [
      { to: '/admin', label: 'Painel', icon: LayoutDashboard, exact: true },
      { to: '/admin/orders', label: 'Pedidos', icon: ClipboardList },
    ],
  },
  {
    title: 'Cadastros',
    items: [
      { to: '/admin/customers', label: 'Clientes', icon: Users },
      { to: '/admin/products', label: 'Produtos', icon: Package },
    ],
  },
  {
    title: 'Gestão',
    items: [
      { to: '/admin/reports', label: 'Relatórios', icon: BarChart3 },
      { to: '/admin/users', label: 'Usuários', icon: UserCog },
    ],
  },
];

function AdminLayout() {
  return (
    <AppShell sections={SECTIONS}>
      <Outlet />
    </AppShell>
  );
}
