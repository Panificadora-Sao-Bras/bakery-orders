import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useClientes } from './queries';

/** Filtro de vários clientes (vazio = todos). */
export function ClientesMultiSelect({
  value,
  onChange,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const { data } = useClientes('', true);
  const rotulo =
    value.length === 0
      ? 'Todos os clientes'
      : value.length === 1
        ? (data?.find((c) => c.id === value[0])?.nome ?? '1 cliente')
        : `${value.length} clientes`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="w-full justify-start font-normal sm:w-60">
          <Users className="text-muted-foreground" />
          <span className="truncate">{rotulo}</span>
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
          const marcado = value.includes(c.id);
          return (
            <DropdownMenuItem
              key={c.id}
              onSelect={(e) => {
                e.preventDefault();
                onChange(marcado ? value.filter((x) => x !== c.id) : [...value, c.id]);
              }}
            >
              <input type="checkbox" readOnly checked={marcado} className="accent-primary size-4" />
              <span className="truncate">
                {c.nome}
                {!c.ativo && <span className="text-muted-foreground"> (inativo)</span>}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
