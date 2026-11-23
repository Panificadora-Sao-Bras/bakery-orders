/** Cents -> "R$ 1.234,56" (only for messages shown to the user). */
export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
