import type { Receivables } from '@orders/shared';
import { brl, dateBR } from './format';

type DebtCustomer = Receivables['customers'][number];

/**
 * Brazilian phone -> digits with country code (55) for wa.me, or null if it does not
 * look like a valid number (DDD + 8/9 digits, optionally already prefixed with 55).
 */
export function whatsappNumber(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) return digits;
  return null;
}

/** Message shown to the customer (user-facing text stays in Portuguese). */
export function debtMessage(customer: DebtCustomer): string {
  // Always the REMAINING amount of each order (partially paid orders show what is still missing).
  const lines = customer.orders.map((o) => {
    const due = o.dueDate
      ? o.overdue
        ? ` (venceu em ${dateBR(o.dueDate)})`
        : ` (vence em ${dateBR(o.dueDate)})`
      : ' (pagamento pendente)';
    const label =
      o.type === 'OPENING_BALANCE'
        ? `Saldo anterior (até ${dateBR(o.deliveryDate)})`
        : dateBR(o.deliveryDate);
    const amount =
      o.paidCents > 0
        ? `faltam ${brl(o.remainingCents)} de ${brl(o.totalCents)}`
        : brl(o.remainingCents);
    return `• ${label} — ${amount}${due}`;
  });
  const overdue =
    customer.overdueCents > 0 ? `\nDestes, ${brl(customer.overdueCents)} já estão vencidos.` : '';
  return [
    `Olá, ${customer.name}! Tudo bem?`,
    '',
    'Segue o resumo dos seus pedidos em aberto:',
    '',
    ...lines,
    '',
    `Total em aberto: ${brl(customer.receivableCents)}.${overdue}`,
    '',
    'Qualquer dúvida, é só nos chamar. Obrigado!',
  ].join('\n');
}

export const whatsappUrl = (number: string, message: string) =>
  `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
