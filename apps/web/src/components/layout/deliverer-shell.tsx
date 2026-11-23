import { Link, useRouterState } from '@tanstack/react-router';
import { ClipboardList, Package, Plus, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { BrandLogo } from './brand-logo';
import { UserMenu } from './user-menu';

const TABS = [
  { to: '/deliverer', label: 'Pedidos', icon: ClipboardList, exact: true },
  { to: '/deliverer/new', label: 'Novo', icon: Plus, highlight: true },
  { to: '/deliverer/customers', label: 'Clientes', icon: Users },
  { to: '/deliverer/products', label: 'Produtos', icon: Package },
] as const;

export function DelivererShell({ children }: { children: React.ReactNode }) {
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
          {TABS.map((a) => {
            const active = 'exact' in a && a.exact ? path === a.to : path.startsWith(a.to);
            return (
              <li key={a.to}>
                <Link
                  to={a.to}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium',
                    active ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  {'highlight' in a ? (
                    <span className="bg-primary text-primary-foreground -mt-5 grid size-12 place-items-center rounded-full shadow-lg ring-4 ring-white">
                      <a.icon className="size-6" />
                    </span>
                  ) : (
                    <a.icon className="size-5" />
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
