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
      receivableCents: cents,
      /** Most recent REGULAR order delivery date, regardless of the selected period. */
      lastOrderDate: isoDate.nullable(),
      /** Most recent non-voided payment date, regardless of the selected period. */
      lastPaymentDate: isoDate.nullable(),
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

/** Age bands of the open balance, counted from the order's delivery date (there is no due date). */
export const AGING_BANDS = [
  { key: 'd0_7', label: 'Até 7 dias', minDays: 0, maxDays: 7 },
  { key: 'd8_30', label: '8 a 30 dias', minDays: 8, maxDays: 30 },
  { key: 'd31_60', label: '31 a 60 dias', minDays: 31, maxDays: 60 },
  { key: 'd61_plus', label: 'Mais de 60 dias', minDays: 61, maxDays: null },
] as const;

/** Open balance TODAY split by how old each open order is. */
export interface ReceivableAging {
  bands: {
    key: (typeof AGING_BANDS)[number]['key'];
    label: string;
    receivableCents: number;
    orderCount: number;
    customerCount: number;
  }[];
  totalCents: number;
  /** Age in days of the oldest open order; null when nothing is open. */
  oldestDays: number | null;
}

interface Change {
  current: number;
  previous: number | null;
}

/**
 * "Métricas" tab (CANCELED orders out of everything):
 * - comparison: the period vs the one right before it with the same length (null for "Tudo")
 * - weekdays: average bags per weekday (total bags / how many of that weekday the period has)
 * - weekly: bags per week (Monday start), last 26 weeks of the period
 * - payment: avgDaysToPay = days between delivery and payment, weighted by value, over the payments
 *   of the period; creditShare = share of the invoiced value sold ON_CREDIT
 * - atRisk (not period-based): active customers whose silence is at least twice their usual gap
 *   between orders (and 7+ days), up to 120 days
 */
export interface Metrics {
  period: { from: string; to: string };
  previous: { from: string; to: string } | null;
  comparison: {
    invoicedCents: Change;
    receivedCents: Change;
    bags: Change;
    orderCount: Change;
    /** Customers with at least one order in the period. */
    buyerCount: Change;
  };
  /** weekday: 0 = Sunday ... 6 = Saturday. */
  weekdays: { weekday: number; bags: number; avgBags: number; days: number }[];
  weekly: { weekStart: string; bags: number }[];
  payment: {
    avgDaysToPay: number | null;
    creditShare: number | null;
    creditCents: number;
    invoicedCents: number;
  };
  atRisk: {
    customerId: string;
    name: string;
    phone: string | null;
    lastOrderDate: string;
    daysSince: number;
    avgGapDays: number;
  }[];
}
