import { createZodDto } from 'nestjs-zod';
import { createPaymentSchema, paymentFiltersSchema } from '@orders/shared';

export class CreatePaymentDto extends createZodDto(createPaymentSchema) {}
export class PaymentFiltersDto extends createZodDto(paymentFiltersSchema) {}
