import { Outlet, createFileRoute } from '@tanstack/react-router';
import { BarChart3, ClipboardList, LayoutDashboard, Package, UserCog, Users } from 'lucide-react';
import { AppShell, type NavSection } from '@/components/layout/app-shell';
import { exigirPapel } from '@/features/auth/guards';

export const Route = createFileRoute('/admin')({
  beforeLoad: () => exigirPapel('ADMIN'),
  component: AdminLayout,
});

const SECOES: NavSection[] = [
  {
    titulo: 'Operação',
    itens: [
      { to: '/admin', label: 'Painel', icone: LayoutDashboard, exato: true },
      { to: '/admin/pedidos', label: 'Pedidos', icone: ClipboardList },
    ],
  },
  {
    titulo: 'Cadastros',
    itens: [
      { to: '/admin/clientes', label: 'Clientes', icone: Users },
      { to: '/admin/produtos', label: 'Produtos', icone: Package },
    ],
  },
  {
    titulo: 'Gestão',
    itens: [
      { to: '/admin/relatorios', label: 'Relatórios', icone: BarChart3 },
      { to: '/admin/usuarios', label: 'Usuários', icone: UserCog },
    ],
  },
];

function AdminLayout() {
  return (
    <AppShell secoes={SECOES}>
      <Outlet />
    </AppShell>
  );
}
