import { Input } from '@/components/ui/input';

/**
 * Campo de valor em reais que trabalha em CENTAVOS (Int).
 * Digite só números: 1 2 5 0 -> R$ 12,50 (teclado numérico no celular).
 */
export function MoneyInput({
  value,
  onChange,
  ...props
}: {
  value: number;
  onChange: (centavos: number) => void;
} & Omit<React.ComponentProps<'input'>, 'value' | 'onChange'>) {
  const texto = (value / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
  return (
    <Input
      {...props}
      inputMode="numeric"
      value={texto}
      onChange={(e) => {
        const digitos = e.target.value.replace(/\D/g, '').slice(0, 9);
        onChange(digitos ? Number(digitos) : 0);
      }}
    />
  );
}
