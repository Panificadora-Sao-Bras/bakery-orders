import { Search, X } from 'lucide-react';
import { LIMITS } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/** Search box with a magnifier and a button to erase the text. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
  ...props
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <div className={cn('relative min-w-52 flex-1', className)}>
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
      <Input
        type="search"
        className="px-9 [&::-webkit-search-cancel-button]:hidden"
        maxLength={LIMITS.search}
        placeholder={placeholder}
        aria-label={props['aria-label'] ?? placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => onChange('')}
          className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** "Limpar filtros" button; only shows while some filter is active. */
export function ClearFilters({ active, onClear }: { active: boolean; onClear: () => void }) {
  if (!active) return null;
  return (
    <Button type="button" variant="ghost" size="sm" onClick={onClear}>
      <X /> Limpar filtros
    </Button>
  );
}
