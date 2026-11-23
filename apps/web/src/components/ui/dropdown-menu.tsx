import * as React from 'react';
import * as Primitive from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

const DropdownMenu = Primitive.Root;
const DropdownMenuTrigger = Primitive.Trigger;

function DropdownMenuContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        sideOffset={sideOffset}
        className={cn(
          'bg-card data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 z-50 min-w-48 rounded-lg border p-1 shadow-lg',
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}

function DropdownMenuItem({
  className,
  destructive,
  ...props
}: React.ComponentProps<typeof Primitive.Item> & { destructive?: boolean }) {
  return (
    <Primitive.Item
      className={cn(
        'flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none select-none data-[disabled]:opacity-50 [&_svg]:size-4',
        destructive
          ? 'text-destructive focus:bg-destructive-soft'
          : 'focus:bg-accent focus:text-accent-foreground',
        className,
      )}
      {...props}
    />
  );
}

const DropdownMenuLabel = ({ className, ...p }: React.ComponentProps<typeof Primitive.Label>) => (
  <Primitive.Label className={cn('px-2.5 py-2 text-sm', className)} {...p} />
);
const DropdownMenuSeparator = (p: React.ComponentProps<typeof Primitive.Separator>) => (
  <Primitive.Separator className="bg-border -mx-1 my-1 h-px" {...p} />
);

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
};
