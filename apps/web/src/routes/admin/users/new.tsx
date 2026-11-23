import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { useCreateUser } from '@/features/users/queries';
import { UserForm } from '@/features/users/user-form';

export const Route = createFileRoute('/admin/users/new')({ component: NewUser });

function NewUser() {
  const navigate = useNavigate();
  const create = useCreateUser();
  return (
    <>
      <PageHeader title="Novo usuário" back={{ to: '/admin/users', label: 'Usuários' }} />
      <UserForm
        mode="criar"
        pending={create.isPending}
        error={create.error?.message}
        onSubmit={(v) =>
          create.mutate(v, {
            onSuccess: () => {
              toast.success('Usuário criado');
              void navigate({ to: '/admin/users' });
            },
          })
        }
      />
    </>
  );
}
