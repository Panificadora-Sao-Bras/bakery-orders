import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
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
  icon: Icon,
  tone = 'primary',
}: {
  title: string;
  value: string;
  detail?: string;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
}) {
  return (
    <Card className="flex items-start gap-4 p-5">
      <div className={cn('grid size-11 shrink-0 place-items-center rounded-lg', TONES[tone])}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-muted-foreground text-[13px]">{title}</p>
        <p className="mt-0.5 truncate text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>
        {detail && <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>}
      </div>
    </Card>
  );
}
