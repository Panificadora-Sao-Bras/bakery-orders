import { Link, Outlet, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { exigirPapel } from '@/features/auth/guards';
import { setSessao, useSessao } from '@/features/auth/session';

export const Route = createFileRoute('/admin')({
  beforeLoad: () => exigirPapel('ADMIN'),
  component: AdminLayout,
});

function AdminLayout() {
  const sessao = useSessao();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const sair = () => {
    setSessao(null);
    qc.clear();
    void navigate({ to: '/login' });
  };

  return (
    <div className="min-h-screen">
      <header className="border-b">
        <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
          <span className="font-semibold">Pedidos Pão</span>
          <nav className="flex flex-1 gap-4 text-sm">
            <Link
              to="/admin"
              activeOptions={{ exact: true }}
              activeProps={{ className: 'font-semibold' }}
            >
              Início
            </Link>
            <Link to="/admin/usuarios" activeProps={{ className: 'font-semibold' }}>
              Usuários
            </Link>
          </nav>
          <span className="text-muted-foreground text-sm">{sessao?.usuario.nome}</span>
          <Button variant="outline" size="sm" onClick={sair}>
            Sair
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-6">
        <Outlet />
      </main>
    </div>
  );
}
