import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useHelp } from '@/lib/use-help';
import { cn } from '@/lib/utils';

const TONES = {
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-destructive-soft text-destructive',
  info: 'bg-info-soft text-info',
} as const;

export function StatCard({
  title,
  value,
  detail,
  help,
  icon: Icon,
  tone = 'primary',
  onClick,
  actionHint,
}: {
  title: string;
  value: string;
  detail?: string;
  /** Plain-language explanation of the number; shown only when the user turns on "Ajuda". */
  help?: string;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  /** Makes the whole card a button. */
  onClick?: () => void;
  actionHint?: string;
}) {
  const { on: showHelp } = useHelp();
  const card = (
    <Card
      className={cn(
        'flex h-full items-start gap-4 p-5',
        onClick && 'hover:border-primary/50 transition-colors',
      )}
    >
      <div className={cn('grid size-11 shrink-0 place-items-center rounded-lg', TONES[tone])}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-muted-foreground text-[13px]">{title}</p>
        <p className="mt-0.5 truncate text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>
        {detail && <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>}
        {help && showHelp && (
          <p className="text-muted-foreground mt-2 border-t pt-2 text-xs leading-snug">{help}</p>
        )}
        {onClick && actionHint && (
          <p className="text-primary mt-1 text-xs font-medium">{actionHint} →</p>
        )}
      </div>
    </Card>
  );

  if (!onClick) return card;
  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-visible:ring-ring/40 block h-full w-full rounded-xl text-left align-top outline-none focus-visible:ring-2"
    >
      {card}
    </button>
  );
}
