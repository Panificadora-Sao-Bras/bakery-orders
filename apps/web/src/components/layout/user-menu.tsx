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
import { setSession, useSession } from '@/features/auth/session';
import { ROLE_LABEL } from '@/lib/labels';

export function initials(name: string) {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? (p[p.length - 1][0] ?? '') : '')).toUpperCase();
}

export function useSignOut() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return () => {
    setSession(null);
    qc.clear();
    void navigate({ to: '/login' });
  };
}

export function UserMenu() {
  const session = useSession();
  const signOut = useSignOut();
  if (!session) return null;
  const { name, role, login } = session.user;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="hover:bg-accent focus-visible:ring-ring/40 flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 outline-none focus-visible:ring-2">
        <span className="bg-primary-soft text-accent-foreground grid size-8 place-items-center rounded-full text-xs font-semibold">
          {initials(name)}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium">{name}</span>
          <span className="text-muted-foreground block text-xs">{ROLE_LABEL[role]}</span>
        </span>
        <ChevronDown className="text-muted-foreground size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="block font-medium">{name}</span>
          <span className="text-muted-foreground block text-xs">@{login}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={signOut}>
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
