import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Underlined tab bar. Controlled: the page decides what each tab shows. */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  items: {
    value: T;
    label: string;
    icon?: LucideIcon;
    /** Greyed out and not clickable; `hint` explains why (tooltip). */
    disabled?: boolean;
    hint?: string;
  }[];
  className?: string;
}) {
  return (
    <div role="tablist" className={cn('mb-6 flex flex-wrap gap-1 border-b', className)}>
      {items.map(({ value: v, label, icon: Icon, disabled, hint }) => {
        const active = v === value;
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={active}
            aria-disabled={disabled}
            disabled={disabled}
            title={disabled ? hint : undefined}
            onClick={() => onChange(v)}
            className={cn(
              '-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 whitespace-nowrap text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/25',
              active
                ? 'border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground border-transparent',
              disabled && 'hover:text-muted-foreground cursor-not-allowed opacity-50',
            )}
          >
            {Icon && <Icon className="size-4" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}
