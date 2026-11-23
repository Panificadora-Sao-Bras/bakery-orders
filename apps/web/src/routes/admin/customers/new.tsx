import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { ClienteForm } from '@/features/clientes/cliente-form';
import { useCriarCliente } from '@/features/clientes/queries';

export const Route = createFileRoute('/admin/clientes/novo')({ component: NovoCliente });

function NovoCliente() {
  const navigate = useNavigate();
  const criar = useCriarCliente();
  return (
    <>
      <PageHeader titulo="Novo cliente" voltar={{ to: '/admin/clientes', label: 'Clientes' }} />
      <ClienteForm
        pending={criar.isPending}
        erro={criar.error?.message}
        onSubmit={({ ativo: _ativo, ...dados }) =>
          criar.mutate(dados, {
            onSuccess: () => {
              toast.success('Cliente cadastrado');
              void navigate({ to: '/admin/clientes' });
            },
          })
        }
      />
    </>
  );
}
