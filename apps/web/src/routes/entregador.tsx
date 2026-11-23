import { Outlet, createFileRoute, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { exigirPapel } from '@/features/auth/guards';
import { setSessao, useSessao } from '@/features/auth/session';

export const Route = createFileRoute('/entregador')({
  beforeLoad: () => exigirPapel('ENTREGADOR'),
  component: EntregadorLayout,
});

function EntregadorLayout() {
  const sessao = useSessao();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const sair = () => {
    setSessao(null);
    qc.clear();
    void navigate({ to: '/login' });
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      <header className="flex items-center justify-between border-b px-4 py-3">
        <span className="font-semibold">Olá, {sessao?.usuario.nome.split(' ')[0]}</span>
        <Button variant="outline" size="sm" onClick={sair}>
          Sair
        </Button>
      </header>
      <main className="flex-1 p-4">
        <Outlet />
      </main>
    </div>
  );
}
