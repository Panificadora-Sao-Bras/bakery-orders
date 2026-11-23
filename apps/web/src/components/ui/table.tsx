import * as React from 'react';
import { cn } from '@/lib/utils';

function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full text-sm', className)} {...props} />
    </div>
  );
}
const Thead = (p: React.ComponentProps<'thead'>) => (
  <thead
    className="bg-muted/60 text-muted-foreground text-left text-xs font-semibold tracking-wide uppercase"
    {...p}
  />
);
const Tr = ({ className, ...p }: React.ComponentProps<'tr'>) => (
  <tr className={cn('border-b last:border-0', className)} {...p} />
);
const Th = ({ className, ...p }: React.ComponentProps<'th'>) => (
  <th className={cn('px-4 py-2.5 font-semibold', className)} {...p} />
);
const Td = ({ className, ...p }: React.ComponentProps<'td'>) => (
  <td className={cn('px-4 py-3 align-middle', className)} {...p} />
);

export { Table, Thead, Tr, Th, Td };
