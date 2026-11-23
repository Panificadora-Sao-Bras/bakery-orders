import { z } from 'zod';

// Values mirror the enums in apps/api/prisma/schema.prisma.

export const RoleEnum = z.enum(['ADMIN', 'DELIVERER']);
export type Role = z.infer<typeof RoleEnum>;
export const Role = RoleEnum.enum;

export const DeliveryStatusEnum = z.enum(['PENDING', 'DELIVERED', 'CANCELED']);
export type DeliveryStatus = z.infer<typeof DeliveryStatusEnum>;
export const DeliveryStatus = DeliveryStatusEnum.enum;

export const PaymentStatusEnum = z.enum(['PENDING', 'PAID']);
export type PaymentStatus = z.infer<typeof PaymentStatusEnum>;
export const PaymentStatus = PaymentStatusEnum.enum;

export const PaymentMethodEnum = z.enum(['CASH', 'PIX', 'CARD', 'ON_CREDIT']);
export type PaymentMethod = z.infer<typeof PaymentMethodEnum>;
export const PaymentMethod = PaymentMethodEnum.enum;
