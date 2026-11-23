import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: string;
  description?: string;
  /** Shows "Section › Title" and a link back to the list. */
  back?: { to: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {back && (
          <nav className="text-muted-foreground mb-1 flex items-center gap-1 text-[13px]">
            <Link to={back.to} className="hover:text-foreground">
              {back.label}
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-foreground">{title}</span>
          </nav>
        )}
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-muted-foreground mt-1 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
