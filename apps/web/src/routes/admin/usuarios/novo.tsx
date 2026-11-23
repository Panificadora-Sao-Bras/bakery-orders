import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useCriarUsuario } from '@/features/usuarios/queries';
import { UsuarioForm } from '@/features/usuarios/usuario-form';

export const Route = createFileRoute('/admin/usuarios/novo')({ component: NovoUsuario });

function NovoUsuario() {
  const navigate = useNavigate();
  const criar = useCriarUsuario();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Novo usuário</h1>
      <UsuarioForm
        modo="criar"
        pending={criar.isPending}
        erro={criar.error?.message}
        onSubmit={(v) =>
          criar.mutate(v, { onSuccess: () => void navigate({ to: '/admin/usuarios' }) })
        }
      />
    </div>
  );
}
