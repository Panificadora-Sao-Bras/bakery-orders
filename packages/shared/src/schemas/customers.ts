import { z } from 'zod';
import { optionalText } from './common';
import { LIMITS } from './limits';

const name = z.string().trim().min(2, 'Nome muito curto').max(LIMITS.personName);

/** CPF or CNPJ: stores digits only. '' becomes null. */
const document = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v === '' || v.length === 11 || v.length === 14, 'CPF (11) ou CNPJ (14 dígitos)')
  .transform((v) => (v === '' ? null : v))
  .nullish();

export const createCustomerSchema = z.object({
  name,
  document,
  phone: optionalText(LIMITS.phone),
  address: optionalText(LIMITS.address),
  notes: optionalText(LIMITS.customerNotes),
});
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;

export const updateCustomerSchema = z
  .object({
    name: name.optional(),
    document,
    phone: optionalText(LIMITS.phone),
    address: optionalText(LIMITS.address),
    notes: optionalText(LIMITS.customerNotes),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Informe ao menos um campo');
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;

export const customerSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  document: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  active: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Customer = z.infer<typeof customerSchema>;

/** Indicators of one customer (admin): what they bought, paid and owe, and how they behave. */
export interface CustomerInsights {
  purchasedCents: number; // REGULAR, non-canceled orders
  orderCount: number;
  avgTicketCents: number;
  paidCents: number; // non-voided payments
  balanceCents: number; // open balance today (includes opening balance)
  openingBalanceCents: number;
  firstOrderDate: string | null;
  lastOrderDate: string | null;
  daysSinceLastOrder: number | null;
  /** Average gap between the customer's most recent order days. */
  avgDaysBetweenOrders: number | null;
  lastPayment: { date: string; amountCents: number } | null;
  last30Cents: number;
  previous30Cents: number;
  /** Oldest to newest; balanceCents is the open balance at the end of that month. */
  monthly: { month: string; purchasedCents: number; paidCents: number; balanceCents: number }[];
  products: {
    productId: string;
    name: string;
    quantity: number;
    totalCents: number;
    orderCount: number;
  }[];
}
