import { z } from 'zod';
import { OrderTypeEnum, PaymentMethodEnum, PaymentStatusEnum } from '../enums';
import { customerSchema } from './customers';
import { paymentSchema } from './payments';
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
 * - invoiced   = sum of REGULAR order totals with deliveryDate in the period (opening balance is NOT revenue)
 * - received   = sum of non-voided payments with paidOn in the period (cash that came in)
 * - receivable = open balance TODAY: sum of (total - paid) of open orders, incl. opening balances
 * - overdue    = part of the open balance of ON_CREDIT orders with dueDate before today (Maceio)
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

/** Open balance is not period-based: only customers filter + overdueOnly ('true' | 'false'). */
export const receivablesFiltersSchema = z.object({
  customerIds: reportFiltersSchema.shape.customerIds,
  overdueOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});
export type ReceivablesFilters = z.infer<typeof receivablesFiltersSchema>;

export const openOrderSchema = z.object({
  id: z.string().uuid(),
  type: OrderTypeEnum,
  deliveryDate: isoDate, // for OPENING_BALANCE it is the "debt up to" date
  dueDate: isoDate.nullable(),
  paymentMethod: PaymentMethodEnum,
  paymentStatus: PaymentStatusEnum,
  totalCents: cents,
  paidCents: cents,
  remainingCents: cents,
  overdue: z.boolean(),
});
export type OpenOrder = z.infer<typeof openOrderSchema>;

/** Customers with open balance (same rules as the dashboard cards). */
export const receivablesSchema = z.object({
  customers: z.array(
    z.object({
      customerId: z.string().uuid(),
      name: z.string(),
      phone: z.string().nullable(),
      receivableCents: cents,
      overdueCents: cents,
      orders: z.array(openOrderSchema),
    }),
  ),
  totals: z.object({
    receivableCents: cents,
    overdueCents: cents,
    customerCount: z.number().int(),
  }),
});
export type Receivables = z.infer<typeof receivablesSchema>;

/** Customer statement: open balance, open orders and recent payments. */
export const customerStatementSchema = z.object({
  customer: customerSchema,
  balanceCents: cents,
  overdueCents: cents,
  openOrders: z.array(openOrderSchema),
  payments: z.array(paymentSchema), // latest 50, voided ones included (flagged)
});
export type CustomerStatement = z.infer<typeof customerStatementSchema>;

/**
 * Individual customer report (spreadsheet + message). Definitions, CANCELED excluded:
 * - ordersCents   = sum of order totals with deliveryDate in the period
 * - previousCents = balance owed before the period: orders before `from` minus payments before `from`
 * - paidCents     = non-voided payments with paidOn in the period
 * - totalCents    = previousCents + ordersCents - paidCents (what is still owed)
 */
export const customerReportFiltersSchema = z.object({
  customerId: z.string().uuid(),
  from: isoDate,
  to: isoDate,
});
export type CustomerReportFilters = z.infer<typeof customerReportFiltersSchema>;

export const customerReportTextSchema = z.object({ text: z.string() });
export type CustomerReportText = z.infer<typeof customerReportTextSchema>;
