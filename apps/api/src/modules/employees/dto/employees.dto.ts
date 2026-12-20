import { createZodDto } from 'nestjs-zod';
import { changeSalarySchema, createEmployeeSchema, updateEmployeeSchema } from '@orders/shared';

export class CreateEmployeeDto extends createZodDto(createEmployeeSchema) {}
export class UpdateEmployeeDto extends createZodDto(updateEmployeeSchema) {}
export class ChangeSalaryDto extends createZodDto(changeSalarySchema) {}
