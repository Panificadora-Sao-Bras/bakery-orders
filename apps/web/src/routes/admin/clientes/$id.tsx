import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { ClienteForm } from '@/features/clientes/cliente-form';
import { useAtualizarCliente, useCliente } from '@/features/clientes/queries';

export const Route = createFileRoute('/admin/clientes/$id')({ component: EditarCliente });

function EditarCliente() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const { data, isPending, error } = useCliente(id);
  const atualizar = useAtualizarCliente(id);
  return (
    <>
      <PageHeader
        titulo={data?.nome ?? 'Editar cliente'}
        voltar={{ to: '/admin/clientes', label: 'Clientes' }}
      />
      {isPending && <Skeleton className="h-72 max-w-2xl" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <ClienteForm
          cliente={data}
          pending={atualizar.isPending}
          erro={atualizar.error?.message}
          onSubmit={(v) =>
            atualizar.mutate(v, {
              onSuccess: () => {
                toast.success('Cliente atualizado');
                void navigate({ to: '/admin/clientes' });
              },
            })
          }
        />
      )}
    </>
  );
}
