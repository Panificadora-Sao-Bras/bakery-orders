import { Outlet, createFileRoute } from '@tanstack/react-router';
import {
  Boxes,
  ClipboardList,
  Landmark,
  LayoutDashboard,
  Package,
  ScrollText,
  UserCog,
  Users,
  UsersRound,
} from 'lucide-react';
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
      { to: '/admin/customers', label: 'Clientes', icon: Users },
    ],
  },
  {
    title: 'Gestão',
    items: [
      { to: '/admin/products', label: 'Produtos', icon: Package },
      { to: '/admin/users', label: 'Usuários', icon: UserCog },
      { to: '/admin/employees', label: 'Funcionários', icon: UsersRound },
      { to: '/admin/company-accounts', label: 'Patrimônio', icon: Landmark },
      { to: '/admin/inventory', label: 'Estoque', icon: Boxes },
      { to: '/admin/audit', label: 'Auditoria', icon: ScrollText },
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
