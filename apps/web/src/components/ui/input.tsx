import * as React from 'react';
import { cn } from '@/lib/utils';

const campo =
  'w-full rounded-md border border-input bg-card px-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground/70 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 aria-invalid:border-destructive';

function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn(campo, 'h-9', className)} {...props} />;
}

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return <textarea className={cn(campo, 'min-h-20 py-2', className)} {...props} />;
}

function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return <select className={cn(campo, 'h-9 pr-8', className)} {...props} />;
}

function Label({ className, ...props }: React.ComponentProps<'label'>) {
  return <label className={cn('text-[13px] font-medium', className)} {...props} />;
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-destructive text-[13px]">{message}</p> : null;
}

/** Label + controle + erro/ajuda, empilhados. */
function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && !error && <p className="text-muted-foreground text-xs">{hint}</p>}
      <FieldError message={error} />
    </div>
  );
}

export { Input, Textarea, Select, Label, FieldError, Field };
