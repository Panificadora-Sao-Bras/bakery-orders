import { useState } from 'react';
import { Check, ChevronsUpDown, Search, X } from 'lucide-react';
import type { Cliente } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useDebounced } from '@/lib/use-debounced';
import { useClientes } from './queries';

/** Seleção de UM cliente com busca (usado no pedido e nos filtros). */
export function ClienteSelect({
  value,
  onChange,
  placeholder = 'Selecionar cliente',
  limpavel,
  invalido,
  id,
}: {
  value?: Cliente | null;
  onChange: (c: Cliente | null) => void;
  placeholder?: string;
  limpavel?: boolean;
  invalido?: boolean;
  id?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const termo = useDebounced(busca);
  const { data, isPending } = useClientes(termo);

  return (
    <DropdownMenu open={aberto} onOpenChange={setAberto}>
      <div className="relative">
        <DropdownMenuTrigger asChild>
          <button
            id={id}
            type="button"
            aria-invalid={invalido}
            className={cn(
              'border-input bg-card flex h-9 w-full items-center justify-between gap-2 rounded-md border px-3 text-left text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/25',
              invalido && 'border-destructive',
            )}
          >
            <span className={cn('truncate', !value && 'text-muted-foreground/70')}>
              {value?.nome ?? placeholder}
            </span>
            <ChevronsUpDown className="text-muted-foreground size-4 shrink-0" />
          </button>
        </DropdownMenuTrigger>
        {limpavel && value && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-0.5 right-8 size-8"
            onClick={() => onChange(null)}
          >
            <X />
            <span className="sr-only">Limpar</span>
          </Button>
        )}
      </div>
      <DropdownMenuContent
        align="start"
        className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-64 p-2"
      >
        <div className="relative mb-2">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
          <Input
            autoFocus
            className="pl-8"
            placeholder="Buscar cliente…"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
          />
        </div>
        <div className="max-h-64 overflow-y-auto">
          {isPending && <p className="text-muted-foreground px-2 py-3 text-sm">Carregando…</p>}
          {data?.length === 0 && (
            <p className="text-muted-foreground px-2 py-3 text-sm">Nenhum cliente encontrado.</p>
          )}
          {data?.map((c) => (
            <DropdownMenuItem
              key={c.id}
              onSelect={() => {
                onChange(c);
                setBusca('');
              }}
            >
              <Check className={cn('shrink-0', value?.id === c.id ? 'opacity-100' : 'opacity-0')} />
              <span className="truncate">{c.nome}</span>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
