import { useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, LogOut } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { setSessao, useSessao } from '@/features/auth/session';
import { PAPEL_LABEL } from '@/lib/labels';

export function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? (p[p.length - 1][0] ?? '') : '')).toUpperCase();
}

export function useSair() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return () => {
    setSessao(null);
    qc.clear();
    void navigate({ to: '/login' });
  };
}

export function UserMenu() {
  const sessao = useSessao();
  const sair = useSair();
  if (!sessao) return null;
  const { nome, papel, login } = sessao.usuario;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hover:bg-accent focus-visible:ring-ring/40 flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 outline-none focus-visible:ring-2">
        <span className="bg-primary-soft text-accent-foreground grid size-8 place-items-center rounded-full text-xs font-semibold">
          {iniciais(nome)}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium">{nome}</span>
          <span className="text-muted-foreground block text-xs">{PAPEL_LABEL[papel]}</span>
        </span>
        <ChevronDown className="text-muted-foreground size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="block font-medium">{nome}</span>
          <span className="text-muted-foreground block text-xs">@{login}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={sair}>
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
