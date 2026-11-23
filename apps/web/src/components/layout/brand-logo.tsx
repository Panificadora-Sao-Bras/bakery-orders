import { Wheat } from 'lucide-react';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';

export function BrandLogo({ compacto, className }: { compacto?: boolean; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-lg shadow-sm">
        <Wheat className="size-5" />
      </div>
      {!compacto && (
        <div className="leading-tight">
          <p className="text-[17px] font-semibold tracking-tight">{BRAND.nome}</p>
        </div>
      )}
    </div>
  );
}
