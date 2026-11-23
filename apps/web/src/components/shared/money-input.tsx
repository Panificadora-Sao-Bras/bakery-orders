import { Input } from '@/components/ui/input';

/**
 * Amount field shown in reais that works in CENTS (Int).
 * Type digits only: 1 2 5 0 -> R$ 12,50 (numeric keyboard on mobile).
 */
export function MoneyInput({
  value,
  onChange,
  ...props
}: {
  value: number;
  onChange: (cents: number) => void;
} & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  const formatted = (value / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
  return (
    <Input
      {...props}
      inputMode="numeric"
      value={formatted}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
        onChange(digits ? Number(digits) : 0);
      }}
    />
  );
}
