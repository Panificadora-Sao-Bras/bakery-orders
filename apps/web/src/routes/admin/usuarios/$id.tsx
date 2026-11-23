import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useAtualizarUsuario, useUsuario } from '@/features/usuarios/queries';
import { UsuarioForm } from '@/features/usuarios/usuario-form';

export const Route = createFileRoute('/admin/usuarios/$id')({ component: EditarUsuario });

function EditarUsuario() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, isPending, error } = useUsuario(id);
  const atualizar = useAtualizarUsuario(id);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">Editar usuário</h1>
      {isPending && <p className="text-muted-foreground text-sm">Carregando…</p>}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <UsuarioForm
          modo="editar"
          usuario={data}
          pending={atualizar.isPending}
          erro={atualizar.error?.message}
          onSubmit={({ senha, ...resto }) =>
            atualizar.mutate(
              { ...resto, ...(senha ? { senha } : {}) },
              { onSuccess: () => void navigate({ to: '/admin/usuarios' }) },
            )
          }
        />
      )}
    </div>
  );
}
