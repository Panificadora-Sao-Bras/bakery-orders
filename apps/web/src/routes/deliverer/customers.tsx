import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { MapPin, Phone, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCustomers } from '@/features/customers/queries';
import { LIMITS } from '@orders/shared';
import { useDebounced } from '@/lib/use-debounced';
import { usePaged } from '@/lib/use-paged';
import { Pagination } from '@/components/shared/pagination';

export const Route = createFileRoute('/deliverer/customers')({ component: CustomersLookup });

function CustomersLookup() {
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const { data, isPending } = useCustomers(term);
  const { items, pagination } = usePaged(data, 10, term);
  
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Clientes</h1>
      <div className="relative">
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          className="h-10 pl-9"
          maxLength={LIMITS.search}
          placeholder="Buscar cliente"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {isPending && <Skeleton className="h-24" />}
      {data?.length === 0 && (
        <Card>
          <EmptyState icon={Users} title="Nenhum cliente encontrado" />
        </Card>
      )}
      <ul className="flex flex-col gap-3">
        {items.map((c) => (
          <li key={c.id}>
            <Card className="flex flex-col gap-1.5 p-4">
              <p className="font-medium">{c.name}</p>
              {c.address && (
                <p className="text-muted-foreground flex items-start gap-1.5 text-sm">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" /> {c.address}
                </p>
              )}
              {c.phone && (
                <a
                  href={`tel:${c.phone}`}
                  className="text-primary flex items-center gap-1.5 text-sm"
                >
                  <Phone className="size-3.5" /> {c.phone}
                </a>
              )}
              {c.notes && <p className="bg-muted/60 rounded-md p-2 text-xs">{c.notes}</p>}
            </Card>
          </li>
        ))}
      </ul>
      {data && data.length > pagination.pageSize && (
        <Card>
          <Pagination {...pagination} />
        </Card>
      )}
    </div>
  );
}
