import { z } from 'zod';
import { ReceivedMethodEnum } from '../enums';
import { cents, isHalfStep, isoDate } from './common';
import { LIMITS } from './limits';

/**
 * Spreadsheet import (one customer per sheet/tab).
 * Flow: upload -> preview (reads and validates, writes NOTHING) -> admin reviews -> commit.
 */

export interface ImportIssue {
  level: 'error' | 'warning';
  message: string;
}

export interface ImportProductColumn {
  header: string;
  productId: string | null;
  productName: string | null;
}

export interface ImportOrderRow {
  /** Number in the "No" column of the sheet. */
  no: number;
  /** Row in the sheet (for the admin to find it). */
  row: number;
  /** null when the date could not be read. */
  date: string | null;
  /** Total typed in the sheet (null when missing). */
  sheetTotalCents: number | null;
  items: { productId: string; quantity: number }[];
  note: string | null;
  /** Index in `priceTiers` used to price the items. */
  tier: number;
  /** Same customer, date and total already exist in the system. */
  duplicate: boolean;
  issues: ImportIssue[];
}

export interface ImportPaymentRow {
  row: number;
  date: string;
  /** The sheet had no year (e.g. "14/05"): it was deduced from the orders. */
  dateInferred: boolean;
  amountCents: number;
  issues: ImportIssue[];
}

export interface ImportPriceTier {
  /** Unit price in cents per productId. Editable in the preview. */
  prices: Record<string, number>;
  firstNo: number;
  lastNo: number;
  count: number;
  /** inferred = solved from the sheet totals; system = fallback to current prices (no match). */
  source: 'inferred' | 'system';
}

export interface ImportIgnoredRow {
  row: number;
  reason: string;
}

export interface ImportSheetPreview {
  sheetName: string;
  /** false when the tab does not look like a customer sheet (nothing else is filled). */
  recognized: boolean;
  customerName: string | null;
  customerMatch: { id: string; name: string } | null;
  customerHasOpeningBalance: boolean;
  products: ImportProductColumn[];
  orders: ImportOrderRow[];
  payments: ImportPaymentRow[];
  priceTiers: ImportPriceTier[];
  /** "Total Anterior" of the sheet, ready to become an OPENING_BALANCE order. */
  openingBalance: { amountCents: number; referenceDate: string } | null;
  /** Numbers typed in the sheet's "Balanço" block, to cross-check against what was read. */
  sheetBalance: {
    ordersCents: number | null;
    previousCents: number | null;
    paidCents: number | null;
    totalCents: number | null;
    quantityByProduct: Record<string, number>;
  };
  ignoredRows: ImportIgnoredRow[];
  issues: ImportIssue[];
}

export interface ImportPreview {
  fileName: string;
  sheets: ImportSheetPreview[];
}

const importOrderInput = z.object({
  date: isoDate,
  /** What the admin saw in the preview; the backend recomputes the total and must match. */
  expectedTotalCents: cents,
  note: z.string().trim().max(LIMITS.orderNotes).nullish(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().positive().max(100000).refine(isHalfStep),
        unitPriceCents: cents,
      }),
    )
    .min(1),
});

export const importCommitSchema = z.object({
  customer: z.discriminatedUnion('mode', [
    z.object({ mode: z.literal('existing'), id: z.string().uuid() }),
    z.object({ mode: z.literal('create'), name: z.string().trim().min(2).max(LIMITS.personName) }),
  ]),
  /** Method recorded on the imported payments (the sheet does not say). */
  paymentMethod: ReceivedMethodEnum,
  openingBalance: z.object({ amountCents: cents.positive(), referenceDate: isoDate }).nullish(),
  orders: z.array(importOrderInput).max(2000),
  payments: z.array(z.object({ date: isoDate, amountCents: cents.positive() })).max(2000),
});
export type ImportCommitInput = z.infer<typeof importCommitSchema>;

export interface ImportCommitResult {
  customerId: string;
  customerName: string;
  customerCreated: boolean;
  ordersCreated: number;
  paymentsCreated: number;
  openingBalanceCreated: boolean;
}
