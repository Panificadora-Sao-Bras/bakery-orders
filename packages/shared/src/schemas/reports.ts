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
  /** "Tudo": ignores `from` and starts at the first order/payment (or at `to` if there is none). */
  all: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});
export type ReportFilters = z.infer<typeof reportFiltersSchema>;

/**
 * Definitions (CANCELED orders are excluded from everything):
 * - invoiced   = sum of REGULAR order totals with deliveryDate in the period (opening balance is NOT revenue)
 * - byProduct  = quantity and value per product over those same orders (all registered products listed)
 * - received   = sum of non-voided payments with paidOn in the period (cash that came in)
 * - receivable = open balance TODAY: sum of (total - paid) of open orders, incl. opening balances
 * - debtorCount = customers with an open balance TODAY
 * - upToDateCount = ACTIVE customers with no open balance TODAY (customers filter applies)
 */
export const dashboardSchema = z.object({
  /** The period actually used (for "Tudo", from is the first day with movement). */
  period: z.object({ from: isoDate, to: isoDate }),
  /** Long periods are grouped by month (`date` is the 1st of the month) to keep the chart readable. */
  granularity: z.enum(['day', 'month']),
  totals: z.object({
    invoicedCents: cents,
    receivedCents: cents,
    receivableCents: cents,
    debtorCount: z.number().int(),
    upToDateCount: z.number().int(),
    orderCount: z.number().int(),
  }),
  byDay: z.array(z.object({ date: isoDate, invoicedCents: cents, receivedCents: cents })),
  /** Every registered product with what was sold in the period (zero included); same orders as `invoicedCents`. */
  byProduct: z.array(
    z.object({
      productId: z.string().uuid(),
      name: z.string(),
      active: z.boolean(),
      /** Bags sold (multiples of 0.5). */
      quantity: z.number(),
      totalCents: cents,
    }),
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

/** Open balance is not period-based: only the customers filter applies. */
export const receivablesFiltersSchema = z.object({
  customerIds: reportFiltersSchema.shape.customerIds,
});
export type ReceivablesFilters = z.infer<typeof receivablesFiltersSchema>;

export const openOrderSchema = z.object({
  id: z.string().uuid(),
  type: OrderTypeEnum,
  deliveryDate: isoDate, // for OPENING_BALANCE it is the "debt up to" date
  paymentMethod: PaymentMethodEnum,
  paymentStatus: PaymentStatusEnum,
  totalCents: cents,
  paidCents: cents,
  remainingCents: cents,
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
      orders: z.array(openOrderSchema),
    }),
  ),
  totals: z.object({
    receivableCents: cents,
    customerCount: z.number().int(),
  }),
});
export type Receivables = z.infer<typeof receivablesSchema>;

/** Customer statement: open balance, open orders and payment history. */
export const customerStatementSchema = z.object({
  customer: customerSchema,
  balanceCents: cents,
  openOrders: z.array(openOrderSchema),
  payments: z.array(paymentSchema), // latest 1000, voided ones included (flagged); paginated by the UI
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

/**
 * Customer-facing statement (screen and PNG sent on WhatsApp). Deliberately has nothing
 * internal: no order notes, no company figures; only what the customer bought and paid.
 */
export interface ClientStatement {
  customerName: string;
  from: string;
  to: string;
  /** Bought in the period, by product, at the price of each order. */
  products: {
    productId: string;
    name: string;
    unit: string;
    /** "bolsa" / "bolsas" for the quantity. */
    unitLabel: string;
    quantity: number;
    totalCents: number;
  }[];
  /** Opening-balance orders dated inside the period (no items). */
  openingInPeriodCents: number;
  orders: {
    date: string;
    totalCents: number;
    isOpeningBalance: boolean;
    items: { name: string; quantity: number }[];
  }[];
  payments: { date: string; amountCents: number; method: string }[];
  ordersCents: number;
  /** Owed before the period (orders - payments before it). */
  previousCents: number;
  paidCents: number;
  /** previousCents + ordersCents - paidCents */
  totalCents: number;
  /** The message ready to paste on WhatsApp. */
  text: string;
}
