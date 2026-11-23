import { useEffect, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Menu, PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { BrandLogo } from './brand-logo';
import { UserMenu } from './user-menu';

export interface NavItem {
  to: string;
  label: string;
  icone: LucideIcon;
  /** Painel: só ativo na rota exata. */
  exato?: boolean;
}
export interface NavSection {
  titulo: string;
  itens: NavItem[];
}

const KEY = 'pedidos.menu-recolhido';

function useRecolhido() {
  const [recolhido, setRecolhido] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, recolhido ? '1' : '0');
    } catch {
      /* ignora */
    }
  }, [recolhido]);
  return [recolhido, setRecolhido] as const;
}

function NavLinks({
  secoes,
  recolhido,
  onNavegar,
}: {
  secoes: NavSection[];
  recolhido?: boolean;
  onNavegar?: () => void;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const ativo = (i: NavItem) =>
    i.exato ? path === i.to : path === i.to || path.startsWith(`${i.to}/`);

  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-5">
      {secoes.map((s) => (
        <div key={s.titulo} className="flex flex-col gap-1">
          {recolhido ? (
            <div className="bg-border mx-3 mb-1 h-px first:hidden" />
          ) : (
            <p className="text-muted-foreground px-3 pb-1 text-[11px] font-semibold tracking-wider uppercase">
              {s.titulo}
            </p>
          )}
          {s.itens.map((i) => (
            <Link
              key={i.to}
              to={i.to as never}
              title={recolhido ? i.label : undefined}
              onClick={onNavegar}
              className={cn(
                'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                recolhido && 'justify-center px-0',
                ativo(i)
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground',
              )}
            >
              <i.icone className="size-[18px] shrink-0" />
              {!recolhido && <span className="truncate">{i.label}</span>}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({
  secoes,
  children,
}: {
  secoes: NavSection[];
  children: React.ReactNode;
}) {
  const [recolhido, setRecolhido] = useRecolhido();
  const [drawer, setDrawer] = useState(false);

  return (
    <div className="min-h-screen">
      {/* Sidebar desktop */}
      <aside
        className={cn(
          'bg-card fixed inset-y-0 left-0 z-30 hidden flex-col border-r transition-[width] duration-200 lg:flex',
          recolhido ? 'w-[76px]' : 'w-64',
        )}
      >
        <div
          className={cn('flex h-16 items-center border-b px-4', recolhido && 'justify-center px-0')}
        >
          <BrandLogo compacto={recolhido} />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <NavLinks secoes={secoes} recolhido={recolhido} />
        </div>
        <div className="border-t p-3">
          <Button
            variant="ghost"
            size={recolhido ? 'icon' : 'sm'}
            className={cn('text-muted-foreground w-full', recolhido && 'mx-auto w-9')}
            onClick={() => setRecolhido(!recolhido)}
            title={recolhido ? 'Expandir menu' : 'Recolher menu'}
          >
            {recolhido ? <PanelLeftOpen /> : <PanelLeftClose />}
            {!recolhido && 'Recolher menu'}
          </Button>
        </div>
      </aside>

      {/* Drawer mobile */}
      <DialogPrimitive.Root open={drawer} onOpenChange={setDrawer}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-40 bg-[#102a1f]/40 lg:hidden" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="bg-card data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left fixed inset-y-0 left-0 z-50 flex w-72 flex-col shadow-xl lg:hidden"
          >
            <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
            <div className="flex h-16 items-center border-b px-4">
              <BrandLogo />
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <NavLinks secoes={secoes} onNavegar={() => setDrawer(false)} />
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <div
        className={cn('transition-[padding] duration-200', recolhido ? 'lg:pl-[76px]' : 'lg:pl-64')}
      >
        <header className="bg-card/90 sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setDrawer(true)}>
            <Menu />
            <span className="sr-only">Abrir menu</span>
          </Button>
          <div className="lg:hidden">
            <BrandLogo compacto />
          </div>
          <p className="text-muted-foreground hidden text-sm lg:block">{BRAND.descricao}</p>
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
