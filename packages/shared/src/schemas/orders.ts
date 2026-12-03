import { z } from 'zod';
import {
  DeliveryStatusEnum,
  OrderTypeEnum,
  PaymentMethodEnum,
  PaymentStatusEnum,
  ReceivedMethodEnum,
} from '../enums';
import { cents, isHalfStep, isoDate, optionalText } from './common';
import { LIMITS } from './limits';

export const orderItemInputSchema = z.object({
  productId: z.string().uuid(),
  quantity: z
    .number()
    .positive('Mínimo 0,5')
    .max(100000)
    .refine(isHalfStep, 'Use múltiplos de 0,5'),
});
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;

/**
 * Prices and total do NOT come from the client: the backend copies the current
 * price of each product and computes the total.
 */
export const createOrderSchema = z
  .object({
    id: z.string().uuid().optional(), // UUID generated on the client (optional)
    customerId: z.string().uuid('Selecione o cliente'),
    deliveryDate: isoDate,
    paymentMethod: PaymentMethodEnum,
    notes: optionalText(LIMITS.orderNotes),
    delivered: z.boolean().default(false), // starts as DELIVERED
    paid: z.boolean().default(false), // starts as PAID (cash/pix/card only)
    items: z.array(orderItemInputSchema).min(1, 'Adicione ao menos um item'),
  })
  .superRefine((v, ctx) => {
    if (v.paymentMethod === 'ON_CREDIT' && v.paid) {
      ctx.addIssue({ code: 'custom', path: ['paid'], message: 'Pedido a prazo nasce pendente' });
    }
    const ids = v.items.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['items'], message: 'Produto repetido nos itens' });
    }
  });
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CreateOrderForm = z.input<typeof createOrderSchema>;

export const updateDeliverySchema = z.object({ deliveryStatus: DeliveryStatusEnum });
export type UpdateDeliveryInput = z.infer<typeof updateDeliverySchema>;

/** PAID pays the remaining balance (optional `method`); PENDING undoes payments exclusive to this order. */
export const updatePaymentSchema = z.object({
  paymentStatus: z.enum(['PENDING', 'PAID']),
  method: ReceivedMethodEnum.optional(),
});
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;

export const orderFiltersSchema = z.object({
  /** Free text: customer, who registered, notes, product, or a date (21/04/2026, 04/2026, 2026-04-21). */
  q: z.string().trim().max(LIMITS.search).optional(),
  customerId: z.string().uuid().optional(),
  deliveryStatus: DeliveryStatusEnum.optional(),
  paymentStatus: PaymentStatusEnum.optional(),
  paymentMethod: PaymentMethodEnum.optional(),
  from: isoDate.optional(), // deliveryDate >=
  to: isoDate.optional(), // deliveryDate <=
  minTotalCents: z.coerce.number().int().nonnegative().optional(), // total >=
  maxTotalCents: z.coerce.number().int().nonnegative().optional(), // total <=
  /** Column to sort by (table headers) and direction. Default: newest delivery first. */
  sortBy: z
    .enum(['date', 'customer', 'items', 'method', 'delivery', 'payment', 'total'])
    .default('date'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
export type OrderFilters = z.infer<typeof orderFiltersSchema>;

export const orderItemSchema = z.object({
  id: z.string().uuid(),
  productId: z.string().uuid(),
  productName: z.string(),
  unit: z.string(),
  quantity: z.number(),
  unitPriceCents: cents,
  subtotalCents: cents,
});
export type OrderItem = z.infer<typeof orderItemSchema>;

const orderBase = z.object({
  id: z.string().uuid(),
  customer: z.object({ id: z.string().uuid(), name: z.string() }),
  createdBy: z.object({ id: z.string().uuid(), name: z.string() }),
  deliveryDate: isoDate,
  deliveryStatus: DeliveryStatusEnum,
  paymentStatus: PaymentStatusEnum,
  paymentMethod: PaymentMethodEnum,
  paidAt: z.string().nullable(),
  totalCents: cents,
  paidCents: cents, // sum of non-voided payment allocations
  type: OrderTypeEnum,
  notes: z.string().nullable(),
  createdAt: z.string(),
});

export const orderSchema = orderBase.extend({ items: z.array(orderItemSchema) });
export type Order = z.infer<typeof orderSchema>;

export const orderSummarySchema = orderBase.extend({
  itemCount: z.number().int(),
  /** Total bags/units in the order (sum of the item quantities, in halves). */
  quantity: z.number(),
});
export type OrderSummary = z.infer<typeof orderSummarySchema>;

export const orderPageSchema = z.object({
  items: z.array(orderSummarySchema),
  total: z.number().int(),
  /** Sum of the REGULAR, non-canceled orders matching the filters (all pages). */
  sumCents: cents,
  /** How many orders that sum covers (REGULAR, non-canceled). */
  activeCount: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type OrderPage = z.infer<typeof orderPageSchema>;

/** Debt from before the system: one entry per customer, total typed by the admin (not computed). */
export const createOpeningBalanceSchema = z.object({
  customerId: z.string().uuid('Selecione o cliente'),
  amountCents: z.number().int().positive('Informe o valor da dívida'),
  referenceDate: isoDate, // "debt up to" date; becomes the order's deliveryDate
  notes: optionalText(LIMITS.orderNotes),
});
export type CreateOpeningBalanceInput = z.infer<typeof createOpeningBalanceSchema>;
