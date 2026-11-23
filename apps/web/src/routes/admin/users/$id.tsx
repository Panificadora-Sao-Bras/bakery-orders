import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useUpdateUser, useUser } from '@/features/users/queries';
import { UserForm } from '@/features/users/user-form';

export const Route = createFileRoute('/admin/users/$id')({ component: EditUser });

function EditUser() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, isPending, error } = useUser(id);
  const update = useUpdateUser(id);

  return (
    <>
      <PageHeader
        title={data?.name ?? 'Editar usuário'}
        back={{ to: '/admin/users', label: 'Usuários' }}
      />
      {isPending && <Skeleton className="h-64 max-w-xl" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <UserForm
          mode="editar"
          user={data}
          pending={update.isPending}
          error={update.error?.message}
          onSubmit={({ password, ...rest }) =>
            update.mutate(
              { ...rest, ...(password ? { password } : {}) },
              {
                onSuccess: () => {
                  toast.success('Usuário atualizado');
                  void navigate({ to: '/admin/users' });
                },
              },
            )
          }
        />
      )}
    </>
  );
}
