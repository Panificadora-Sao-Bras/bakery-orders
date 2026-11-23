import { createZodDto } from 'nestjs-zod';
import {
  createOpeningBalanceSchema,
  createOrderSchema,
  orderFiltersSchema,
  updateDeliverySchema,
  updatePaymentSchema,
} from '@orders/shared';

export class CreateOrderDto extends createZodDto(createOrderSchema) {}
export class UpdateDeliveryDto extends createZodDto(updateDeliverySchema) {}
export class UpdatePaymentDto extends createZodDto(updatePaymentSchema) {}
export class OrderFiltersDto extends createZodDto(orderFiltersSchema) {}
export class CreateOpeningBalanceDto extends createZodDto(createOpeningBalanceSchema) {}
