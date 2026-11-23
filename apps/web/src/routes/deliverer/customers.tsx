import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { MapPin, Phone, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useClientes } from '@/features/clientes/queries';
import { useDebounced } from '@/lib/use-debounced';

export const Route = createFileRoute('/entregador/clientes')({ component: ClientesConsulta });

function ClientesConsulta() {
  const [busca, setBusca] = useState('');
  const { data, isPending } = useClientes(useDebounced(busca));
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold tracking-tight">Clientes</h1>
      <div className="relative">
        <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          className="h-10 pl-9"
          placeholder="Buscar cliente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>
      {isPending && <Skeleton className="h-24" />}
      {data?.length === 0 && (
        <Card>
          <EmptyState icone={Users} titulo="Nenhum cliente encontrado" />
        </Card>
      )}
      <ul className="flex flex-col gap-3">
        {data?.map((c) => (
          <li key={c.id}>
            <Card className="flex flex-col gap-1.5 p-4">
              <p className="font-medium">{c.nome}</p>
              {c.endereco && (
                <p className="text-muted-foreground flex items-start gap-1.5 text-sm">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" /> {c.endereco}
                </p>
              )}
              {c.telefone && (
                <a
                  href={`tel:${c.telefone}`}
                  className="text-primary flex items-center gap-1.5 text-sm"
                >
                  <Phone className="size-3.5" /> {c.telefone}
                </a>
              )}
              {c.observacoes && (
                <p className="bg-muted/60 rounded-md p-2 text-xs">{c.observacoes}</p>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
