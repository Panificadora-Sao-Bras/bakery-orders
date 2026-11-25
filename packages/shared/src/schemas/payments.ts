import { z } from 'zod';
import { OrderTypeEnum, ReceivedMethodEnum } from '../enums';
import { cents, isoDate, optionalText } from './common';
import { LIMITS } from './limits';

/**
 * A payment belongs to a customer and is spread over the customer's open orders,
 * oldest first (or only over `orderIds`, when given). It can never exceed the open balance.
 */
export const createPaymentSchema = z.object({
  customerId: z.string().uuid('Selecione o cliente'),
  amountCents: z.number().int('Informe o valor em centavos').positive('Informe o valor pago'),
  paidOn: isoDate,
  method: ReceivedMethodEnum,
  notes: optionalText(LIMITS.paymentNotes),
  orderIds: z.array(z.string().uuid()).optional(),
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const paymentFiltersSchema = z.object({
  customerId: z.string().uuid().optional(),
  from: isoDate.optional(), // paidOn >=
  to: isoDate.optional(), // paidOn <=
});
export type PaymentFilters = z.infer<typeof paymentFiltersSchema>;

export const paymentAllocationSchema = z.object({
  orderId: z.string().uuid(),
  orderType: OrderTypeEnum,
  deliveryDate: isoDate,
  amountCents: cents,
});
export type PaymentAllocation = z.infer<typeof paymentAllocationSchema>;

export const paymentSchema = z.object({
  id: z.string().uuid(),
  customer: z.object({ id: z.string().uuid(), name: z.string() }),
  amountCents: cents,
  paidOn: isoDate,
  method: ReceivedMethodEnum,
  notes: z.string().nullable(),
  createdBy: z.object({ id: z.string().uuid(), name: z.string() }),
  createdAt: z.string(),
  voidedAt: z.string().nullable(),
  allocations: z.array(paymentAllocationSchema),
});
export type Payment = z.infer<typeof paymentSchema>;
