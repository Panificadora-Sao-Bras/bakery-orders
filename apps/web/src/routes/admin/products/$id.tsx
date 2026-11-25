import { createFileRoute } from '@tanstack/react-router';
import { History } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Pagination } from '@/components/shared/pagination';
import { usePaged } from '@/lib/use-paged';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { ProductForm } from '@/features/products/product-form';
import {
  useChangePrice,
  useUpdateProduct,
  usePriceHistory,
  useProduct,
} from '@/features/products/queries';
import { brl, dateTimeBR } from '@/lib/format';

export const Route = createFileRoute('/admin/products/$id')({ component: ProductDetails });

function ProductDetails() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useProduct(id);
  const update = useUpdateProduct(id);
  const changePrice = useChangePrice(id);
  const history = usePriceHistory(id, true);
  const prices = usePaged(history.data, 8);

  return (
    <>
      <PageHeader
        title={data?.name ?? 'Produto'}
        description={
          data ? `Preço atual: ${brl(data.currentPriceCents)} por ${data.unit}` : undefined
        }
        back={{ to: '/admin/products', label: 'Produtos' }}
      />
      {isPending && <Skeleton className="h-72" />}
      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-6">
            <ProductForm
              product={data}
              pending={update.isPending || changePrice.isPending}
              error={update.error?.message ?? changePrice.error?.message}
              onSubmit={async ({ active, name, description, unit, priceCents }) => {
                try {
                  await update.mutateAsync({ active, name, description, unit });
                  if (priceCents !== data.currentPriceCents) {
                    await changePrice.mutateAsync({ priceCents });
                  }
                  toast.success(
                    active === false
                      ? 'Produto salvo e inativado. Marque "Mostrar inativos" na lista para vê-lo.'
                      : 'Produto atualizado',
                  );
                } catch {
                  /* a mensagem de erro aparece no formulário */
                }
              }}
            />
          </div>
          <div className="flex flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="text-primary size-4" /> Histórico de preços
                </CardTitle>
              </CardHeader>
              <div className="pt-3">
                {history.isPending && <Skeleton className="mx-5 mb-5 h-24" />}
                {history.data && (
                  <Table>
                    <Thead>
                      <tr>
                        <Th>Vigente desde</Th>
                        <Th className="text-right">Preço</Th>
                        <Th>Alterado por</Th>
                      </tr>
                    </Thead>
                    <tbody>
                      {prices.items.map((h, i) => (
                        <Tr key={h.id}>
                          <Td className="text-muted-foreground">
                            {dateTimeBR(h.effectiveFrom)}
                            {prices.pagination.page === 1 && i === 0 && (
                              <span className="text-primary ml-2 text-xs font-medium">atual</span>
                            )}
                          </Td>
                          <Td className="text-right font-medium tabular-nums">
                            {brl(h.priceCents)}
                          </Td>
                          <Td>{h.changedBy.name}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                {history.data && history.data.length > 0 && <Pagination {...prices.pagination} />}
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
