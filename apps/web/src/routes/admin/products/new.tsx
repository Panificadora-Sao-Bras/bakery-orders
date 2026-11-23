import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { ProductForm } from '@/features/products/product-form';
import { useCreateProduct } from '@/features/products/queries';

export const Route = createFileRoute('/admin/products/new')({ component: NewProduct });

function NewProduct() {
  const navigate = useNavigate();
  const create = useCreateProduct();
  return (
    <>
      <PageHeader title="Novo produto" back={{ to: '/admin/products', label: 'Produtos' }} />
      <div className="max-w-2xl">
        <ProductForm
          pending={create.isPending}
          error={create.error?.message}
          onSubmit={({ active: _active, ...input }) =>
            create.mutate(input, {
              onSuccess: () => {
                toast.success('Produto cadastrado');
                void navigate({ to: '/admin/products' });
              },
            })
          }
        />
      </div>
    </>
  );
}
