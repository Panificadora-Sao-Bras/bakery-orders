import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { matchesSearch } from '@orders/shared';
import { SearchInput } from '@/components/shared/filters';
import { Package } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useProducts } from '@/features/products/queries';
import { brl } from '@/lib/format';
import { usePaged } from '@/lib/use-paged';
import { Pagination } from '@/components/shared/pagination';

export const Route = createFileRoute('/deliverer/products')({ component: ProductsLookup });

function ProductsLookup() {
  const [search, setSearch] = useState('');
  const { data: all, isPending } = useProducts();
  const data = all?.filter((p) => matchesSearch(search, [p.name, p.description, p.unit]));
  const { items, pagination } = usePaged(data, 10, search);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Produtos</h1>
        <p className="text-muted-foreground text-sm">Preços vigentes.</p>
      </div>
      {all && all.length > 0 && (
        <SearchInput
          className="[&_input]:h-10"
          placeholder="Buscar produto"
          value={search}
          onChange={setSearch}
        />
      )}
      {isPending && <Skeleton className="h-32" />}
      {data?.length === 0 && (
        <Card>
          <EmptyState
            icon={Package}
            title={all?.length ? 'Nenhum produto encontrado' : 'Nenhum produto ativo'}
          />
        </Card>
      )}
      <Card className="divide-y">
        {items.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{p.name}</p>
              {p.description && (
                <p className="text-muted-foreground truncate text-xs">{p.description}</p>
              )}
            </div>
            <p className="font-semibold tabular-nums">
              {brl(p.currentPriceCents)}{' '}
              <span className="text-muted-foreground text-xs font-normal">/ {p.unit}</span>
            </p>
          </div>
        ))}
        {data && data.length > pagination.pageSize && <Pagination {...pagination} />}
      </Card>
    </div>
  );
}
