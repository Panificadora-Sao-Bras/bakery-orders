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

/** Same filters as the dashboard + `overdueOnly` (query string: 'true' | 'false'). */
export const receivablesFiltersSchema = reportFiltersSchema.extend({
  overdueOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});
export type ReceivablesFilters = z.infer<typeof receivablesFiltersSchema>;

/**
 * Customers with open balance (same rules as the dashboard cards): CANCELED orders
 * are excluded; "receivable" = paymentStatus PENDING; "overdue" = ON_CREDIT pending
 * with dueDate before today (Maceio).
 */
export const receivablesSchema = z.object({
  customers: z.array(
    z.object({
      customerId: z.string().uuid(),
      name: z.string(),
      phone: z.string().nullable(),
      receivableCents: cents,
      overdueCents: cents,
      orders: z.array(
        z.object({
          id: z.string().uuid(),
          deliveryDate: isoDate,
          dueDate: isoDate.nullable(),
          paymentMethod: PaymentMethodEnum,
          totalCents: cents,
          overdue: z.boolean(),
        }),
      ),
    }),
  ),
  totals: z.object({
    receivableCents: cents,
    overdueCents: cents,
    customerCount: z.number().int(),
  }),
});
export type Receivables = z.infer<typeof receivablesSchema>;
