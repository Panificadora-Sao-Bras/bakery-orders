import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Boxes, Plus } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useInventory } from '@/features/inventory/queries';
import { ProductionEntryDialog } from '@/features/inventory/production-entry-dialog';
import { brl, qty } from '@/lib/format';
import { useSort, useSorted } from '@/lib/use-sort';

export const Route = createFileRoute('/admin/inventory/')({ component: InventoryPage });

function InventoryPage() {
  const { data, isPending, error } = useInventory();
  const [launching, setLaunching] = useState(false);
  const { sort, toggle } = useSort<'name' | 'cost' | 'price' | 'produced' | 'sold' | 'stock'>(
    { key: 'name', dir: 'asc' },
    ['cost', 'price', 'produced', 'sold', 'stock'],
  );
  const sorted = useSorted(data, sort, {
    name: (i) => i.name,
    cost: (i) => i.costCents,
    price: (i) => i.currentPriceCents,
    produced: (i) => i.producedTotal,
    sold: (i) => i.soldTotal,
    stock: (i) => i.stockOnHand,
  });
  const sortProps = { sort, onSort: toggle };

  return (
    <>
      <PageHeader
        title="Estoque"
        description="Custo vs. preço de venda e saldo em estoque (produzido − vendido)."
        actions={
          <Button onClick={() => setLaunching(true)} disabled={!data?.length}>
            <Plus /> Lançar produção
          </Button>
        }
      />
      <Card>
        {isPending && (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.length === 0 && (
          <EmptyState
            icon={Boxes}
            title="Nenhum produto cadastrado"
            description="Cadastre produtos em Produtos antes de controlar o estoque."
          />
        )}
        {data && data.length > 0 && (
          <Table>
            <Thead>
              <tr>
                <SortHeader label="Produto" sortKey="name" {...sortProps} />
                <SortHeader
                  label="Custo"
                  sortKey="cost"
                  align="right"
                  className="hidden text-right md:table-cell"
                  {...sortProps}
                />
                <SortHeader
                  label="Preço de venda"
                  sortKey="price"
                  align="right"
                  className="text-right"
                  {...sortProps}
                />
                <SortHeader
                  label="Produzido"
                  sortKey="produced"
                  align="right"
                  className="hidden text-right sm:table-cell"
                  {...sortProps}
                />
                <SortHeader
                  label="Vendido"
                  sortKey="sold"
                  align="right"
                  className="hidden text-right sm:table-cell"
                  {...sortProps}
                />
                <SortHeader
                  label="Em estoque"
                  sortKey="stock"
                  align="right"
                  className="text-right"
                  {...sortProps}
                />
                <Th>Hoje</Th>
              </tr>
            </Thead>
            <tbody>
              {sorted?.map((i) => (
                <Tr key={i.productId}>
                  <Td className={i.active ? 'font-medium' : 'text-muted-foreground font-medium'}>
                    {i.name} ({i.unit})
                  </Td>
                  <Td className="hidden text-right tabular-nums md:table-cell">
                    {i.costCents === null ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      brl(i.costCents)
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">{brl(i.currentPriceCents)}</Td>
                  <Td className="hidden text-right tabular-nums sm:table-cell">
                    {qty(i.producedTotal)}
                  </Td>
                  <Td className="hidden text-right tabular-nums sm:table-cell">
                    {qty(i.soldTotal)}
                  </Td>
                  <Td
                    className={
                      i.stockOnHand < 0
                        ? 'text-destructive text-right font-semibold tabular-nums'
                        : 'text-right font-semibold tabular-nums'
                    }
                  >
                    {qty(i.stockOnHand)}
                  </Td>
                  <Td>
                    {i.producedToday > 0 && (
                      <Badge variant="success">+{qty(i.producedToday)}</Badge>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <ProductionEntryDialog
        items={data ?? []}
        open={launching}
        onClose={() => setLaunching(false)}
      />
    </>
  );
}
