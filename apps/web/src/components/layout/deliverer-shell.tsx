import { Link, useRouterState } from '@tanstack/react-router';
import { ClipboardList, Package, Plus, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandLogo } from './brand-logo';
import { UserMenu } from './user-menu';

const ABAS = [
  { to: '/entregador', label: 'Pedidos', icone: ClipboardList, exato: true },
  { to: '/entregador/novo', label: 'Novo', icone: Plus, destaque: true },
  { to: '/entregador/clientes', label: 'Clientes', icone: Users },
  { to: '/entregador/produtos', label: 'Produtos', icone: Package },
] as const;

export function EntregadorShell({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col">
      <header className="bg-card/95 sticky top-0 z-20 flex h-14 items-center justify-between border-b px-4 backdrop-blur">
        <BrandLogo />
        <UserMenu />
      </header>
      <main className="flex-1 p-4 pb-28">{children}</main>
      <nav
        aria-label="Navegação"
        className="bg-card fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-4">
          {ABAS.map((a) => {
            const ativo = 'exato' in a && a.exato ? path === a.to : path.startsWith(a.to);
            return (
              <li key={a.to}>
                <Link
                  to={a.to}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium',
                    ativo ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  {'destaque' in a ? (
                    <span className="bg-primary text-primary-foreground -mt-5 grid size-12 place-items-center rounded-full shadow-lg ring-4 ring-white">
                      <a.icone className="size-6" />
                    </span>
                  ) : (
                    <a.icone className="size-5" />
                  )}
                  {a.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
