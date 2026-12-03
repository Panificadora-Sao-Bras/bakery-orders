import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCustomers } from './queries';

/** Multi-customer filter (empty = all). */
export function CustomersMultiSelect({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const { data } = useCustomers('', 'all');
  const label =
    value.length === 0
      ? 'Todos os clientes'
      : value.length === 1
        ? (data?.find((c) => c.id === value[0])?.name ?? '1 cliente')
        : `${value.length} clientes`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-full justify-start font-normal sm:w-60">
          <Users className="text-muted-foreground" />
          <span className="truncate">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 w-72 overflow-y-auto">
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            onChange([]);
          }}
        >
          <input
            type="checkbox"
            readOnly
            checked={value.length === 0}
            className="accent-primary size-4"
          />
          Todos os clientes
        </DropdownMenuItem>
        {data?.map((c) => {
          const isChecked = value.includes(c.id);
          return (
            <DropdownMenuItem
              key={c.id}
              onSelect={(e) => {
                e.preventDefault();
                onChange(isChecked ? value.filter((x) => x !== c.id) : [...value, c.id]);
              }}
            >
              <input
                type="checkbox"
                readOnly
                checked={isChecked}
                className="accent-primary size-4"
              />
              <span className="truncate">
                {c.name}
                {!c.active && <span className="text-muted-foreground"> (inativo)</span>}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
