import { useEffect, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Menu, PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConditionalTooltip, TooltipProvider } from '@/components/ui/tooltip';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';
import { BrandLogo } from './brand-logo';
import { UserMenu } from './user-menu';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Dashboard: only active on the exact route. */
  exact?: boolean;
}
export interface NavSection {
  title: string;
  items: NavItem[];
}

const KEY = 'bakery.menu-collapsed';

function useCollapsed() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(KEY, collapsed ? '1' : '0');
    } catch {
      /* ignora */
    }
  }, [collapsed]);
  return [collapsed, setCollapsed] as const;
}

function NavLinks({
  sections,
  collapsed,
  onNavigate,
}: {
  sections: NavSection[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const active = (i: NavItem) =>
    i.exact ? path === i.to : path === i.to || path.startsWith(`${i.to}/`);

  return (
    <nav aria-label="Menu principal" className="flex flex-col gap-5">
      {sections.map((s) => (
        <div key={s.title} className="flex flex-col gap-1">
          {collapsed ? (
            <div className="bg-border mx-3 mb-1 h-px first:hidden" />
          ) : (
            <p className="text-muted-foreground px-3 pb-1 text-[11px] font-semibold tracking-wider uppercase">
              {s.title}
            </p>
          )}
          {s.items.map((i) => (
            <ConditionalTooltip key={i.to} enabled={!!collapsed} label={i.label}>
              <Link
                to={i.to as never}
                onClick={onNavigate}
                className={cn(
                  'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                  collapsed && 'justify-center px-0',
                  active(i)
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-foreground/80 hover:bg-accent hover:text-accent-foreground',
                )}
              >
                <i.icon className="size-[18px] shrink-0" />
                {!collapsed && <span className="truncate">{i.label}</span>}
              </Link>
            </ConditionalTooltip>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({
  sections,
  children,
}: {
  sections: NavSection[];
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useCollapsed();
  const [drawer, setDrawer] = useState(false);

  return (
    <TooltipProvider>
      <div className="min-h-screen">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            'bg-card fixed inset-y-0 left-0 z-30 hidden flex-col border-r transition-[width] duration-200 lg:flex',
            collapsed ? 'w-[76px]' : 'w-64',
          )}
        >
          <div
            className={cn(
              'flex h-16 items-center border-b px-4',
              collapsed && 'justify-center px-0',
            )}
          >
            <BrandLogo compact={collapsed} name={BRAND.shortName} />
          </div>
          <div className="flex-1 overflow-x-hidden overflow-y-auto p-3">
            <NavLinks sections={sections} collapsed={collapsed} />
          </div>
          <div className={cn('border-t p-3', collapsed && 'flex justify-center')}>
            <ConditionalTooltip enabled={collapsed} label="Expandir menu">
              <Button
                variant="ghost"
                size={collapsed ? 'icon' : 'sm'}
                className={cn('text-muted-foreground', !collapsed && 'w-full')}
                onClick={() => setCollapsed(!collapsed)}
                aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
              >
                {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                {!collapsed && 'Recolher menu'}
              </Button>
            </ConditionalTooltip>
          </div>
        </aside>

        {/* Mobile drawer */}
        <DialogPrimitive.Root open={drawer} onOpenChange={setDrawer}>
          <DialogPrimitive.Portal>
            <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-40 bg-[#2b2118]/40 lg:hidden" />
            <DialogPrimitive.Content
              aria-describedby={undefined}
              className="bg-card data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left fixed inset-y-0 left-0 z-50 flex w-72 flex-col shadow-xl lg:hidden"
            >
              <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
              <div className="flex h-16 items-center border-b px-4">
                <BrandLogo name={BRAND.shortName} />
              </div>
              <div className="flex-1 overflow-x-hidden overflow-y-auto p-3">
                <NavLinks sections={sections} onNavigate={() => setDrawer(false)} />
              </div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        </DialogPrimitive.Root>

        <div
          className={cn(
            'transition-[padding] duration-200',
            collapsed ? 'lg:pl-[76px]' : 'lg:pl-64',
          )}
        >
          <header className="bg-card/90 sticky top-0 z-20 flex h-16 items-center gap-3 border-b px-4 backdrop-blur sm:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setDrawer(true)}
            >
              <Menu />
              <span className="sr-only">Abrir menu</span>
            </Button>
            <div className="lg:hidden">
              <BrandLogo compact />
            </div>
            <p className="text-muted-foreground hidden text-sm lg:block">{BRAND.description}</p>
            <div className="ml-auto">
              <UserMenu />
            </div>
          </header>
          <main className="mx-auto w-full max-w-7xl p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </TooltipProvider>
  );
}
