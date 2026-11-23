import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useAtualizarUsuario, useUsuario } from '@/features/usuarios/queries';
import { UsuarioForm } from '@/features/usuarios/usuario-form';

export const Route = createFileRoute('/admin/usuarios/$id')({ component: EditarUsuario });

function EditarUsuario() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, isPending, error } = useUsuario(id);
  const atualizar = useAtualizarUsuario(id);

  return (
    <>
      <PageHeader
        titulo={data?.nome ?? 'Editar usuário'}
        voltar={{ to: '/admin/usuarios', label: 'Usuários' }}
      />
      {isPending && <Skeleton className="h-64 max-w-xl" />}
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
              {
                onSuccess: () => {
                  toast.success('Usuário atualizado');
                  void navigate({ to: '/admin/usuarios' });
                },
              },
            )
          }
        />
      )}
    </>
  );
}
