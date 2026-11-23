import { z } from 'zod';
import { PaymentMethodEnum } from '../enums';
import { cents, isoDate } from './common';

/** Query string: customerIds is a comma-separated list (empty = all customers). */
export const reportFiltersSchema = z.object({
  from: isoDate,
  to: isoDate,
  customerIds: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').filter(Boolean) : []))
    .pipe(z.array(z.string().uuid())),
});
export type ReportFilters = z.infer<typeof reportFiltersSchema>;

/**
 * Definitions (CANCELED orders are excluded from everything):
 * - invoiced   = sum of order totals with deliveryDate in the period
 * - received   = part of invoiced with paymentStatus PAID
 * - receivable = invoiced - received
 * - overdue    = ON_CREDIT pending with dueDate before today (Maceio)
 */
export const dashboardSchema = z.object({
  period: z.object({ from: isoDate, to: isoDate }),
  totals: z.object({
    invoicedCents: cents,
    receivedCents: cents,
    receivableCents: cents,
    overdueCents: cents,
    orderCount: z.number().int(),
  }),
  byDay: z.array(z.object({ date: isoDate, invoicedCents: cents, receivedCents: cents })),
  byPaymentMethod: z.array(
    z.object({ method: PaymentMethodEnum, totalCents: cents, count: z.number().int() }),
  ),
  topCustomers: z.array(
    z.object({
      customerId: z.string().uuid(),
      name: z.string(),
      invoicedCents: cents,
      receivableCents: cents,
    }),
  ),
});
export type Dashboard = z.infer<typeof dashboardSchema>;
