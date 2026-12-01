import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function BrandLogo({
  compact,
  name = BRAND.name,
  className,
}: {
  compact?: boolean;
  /** Text next to the logo (defaults to the full brand name). */
  name?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img src="/logo.svg" alt="" className="size-10 shrink-0" />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-balance">{name}</p>
        </div>
      )}
    </div>
  );
}
