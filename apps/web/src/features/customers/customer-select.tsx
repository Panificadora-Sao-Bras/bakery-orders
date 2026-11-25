import { useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { LIMITS, type Customer } from '@orders/shared';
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
import { useCustomers } from './queries';

/** Pick ONE customer with search (used in the order form and in filters). */
export function CustomerSelect({
  value,
  onChange,
  placeholder = 'Selecionar cliente',
  clearable,
  invalid,
  id,
}: {
  value?: Customer | null;
  onChange: (c: Customer | null) => void;
  placeholder?: string;
  clearable?: boolean;
  invalid?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const term = useDebounced(search);
  const { data, isPending } = useCustomers(term);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <div className="relative">
        <DropdownMenuTrigger asChild>
          <button
            id={id}
            type="button"
            aria-invalid={invalid}
            className={cn(
              'border-input bg-card flex h-9 w-full items-center justify-between gap-2 rounded-md border px-3 text-left text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/25',
              invalid && 'border-destructive',
            )}
          >
            <span className={cn('truncate', !value && 'text-muted-foreground/70')}>
              {value?.name ?? placeholder}
            </span>
            <ChevronDown className="text-muted-foreground size-4 shrink-0" />
          </button>
        </DropdownMenuTrigger>
        {clearable && value && (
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
            maxLength={LIMITS.search}
            placeholder="Buscar cliente…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
                setSearch('');
              }}
            >
              <Check className={cn('shrink-0', value?.id === c.id ? 'opacity-100' : 'opacity-0')} />
              <span className="truncate">{c.name}</span>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
