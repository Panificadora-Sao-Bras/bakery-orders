import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function BrandLogo({ compact, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <img src="/logo.svg" alt="" className="size-10 shrink-0" />
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p className="text-[15px] font-semibold tracking-tight text-balance">{BRAND.name}</p>
        </div>
      )}
    </div>
  );
}
