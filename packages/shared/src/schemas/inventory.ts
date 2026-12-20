import { z } from 'zod';
import { cents, isoDate } from './common';

const quantityProduced = z.number().positive('Quantidade deve ser maior que zero');

export const createProductionEntrySchema = z.object({
  productId: z.string().uuid(),
  date: isoDate,
  quantityProduced,
});
export type CreateProductionEntryInput = z.infer<typeof createProductionEntrySchema>;

export const productionEntrySchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  date: isoDate,
  quantityProduced: z.number(),
  createdBy: z.object({ id: z.string().uuid(), name: z.string() }),
  createdAt: z.string(),
});
export type ProductionEntry = z.infer<typeof productionEntrySchema>;

/**
 * One row per product: cost (what we pay) vs. current sale price (market), plus stock on hand
 * computed as produced (ever) minus sold (non-canceled order items, ever) — not stored.
 */
export const inventoryItemSchema = z.object({
  productId: z.string().uuid(),
  name: z.string(),
  unit: z.string(),
  active: z.boolean(),
  costCents: cents.nullable(),
  currentPriceCents: cents,
  producedTotal: z.number(),
  soldTotal: z.number(),
  stockOnHand: z.number(),
  producedToday: z.number(),
});
export type InventoryItem = z.infer<typeof inventoryItemSchema>;
