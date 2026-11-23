import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { ProdutoForm } from '@/features/produtos/produto-form';
import { useCriarProduto } from '@/features/produtos/queries';

export const Route = createFileRoute('/admin/produtos/novo')({ component: NovoProduto });

function NovoProduto() {
  const navigate = useNavigate();
  const criar = useCriarProduto();
  return (
    <>
      <PageHeader titulo="Novo produto" voltar={{ to: '/admin/produtos', label: 'Produtos' }} />
      <div className="max-w-2xl">
        <ProdutoForm
          pending={criar.isPending}
          erro={criar.error?.message}
          onSubmit={({ ativo: _ativo, ...dados }) =>
            criar.mutate(dados, {
              onSuccess: () => {
                toast.success('Produto cadastrado');
                void navigate({ to: '/admin/produtos' });
              },
            })
          }
        />
      </div>
    </>
  );
}
