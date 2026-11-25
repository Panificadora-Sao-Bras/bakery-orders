import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useHelp } from '@/lib/use-help';
import { cn } from '@/lib/utils';

/** Shows/hides the explanations on the page ("O que significa cada número?"). */
export function HelpToggle() {
  const { on, toggle } = useHelp();
  return (
    <Button
      type="button"
      variant="outline"
      onClick={toggle}
      aria-pressed={on}
      title={on ? 'Ocultar as explicações' : 'Mostrar o que significa cada número'}
      className={cn(on && 'border-primary/40 bg-primary-soft text-primary')}
    >
      <CircleHelp /> Ajuda
    </Button>
  );
}
