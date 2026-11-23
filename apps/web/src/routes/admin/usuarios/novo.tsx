import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { useCriarUsuario } from '@/features/usuarios/queries';
import { UsuarioForm } from '@/features/usuarios/usuario-form';

export const Route = createFileRoute('/admin/usuarios/novo')({ component: NovoUsuario });

function NovoUsuario() {
  const navigate = useNavigate();
  const criar = useCriarUsuario();
  return (
    <>
      <PageHeader titulo="Novo usuário" voltar={{ to: '/admin/usuarios', label: 'Usuários' }} />
      <UsuarioForm
        modo="criar"
        pending={criar.isPending}
        erro={criar.error?.message}
        onSubmit={(v) =>
          criar.mutate(v, {
            onSuccess: () => {
              toast.success('Usuário criado');
              void navigate({ to: '/admin/usuarios' });
            },
          })
        }
      />
    </>
  );
}
