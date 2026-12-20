import { z } from 'zod';
import { cents, isoDate, optionalText } from './common';
import { LIMITS } from './limits';

const name = z.string().trim().min(2, 'Nome muito curto').max(LIMITS.personName);
const position = z.string().trim().min(2, 'Cargo muito curto').max(LIMITS.position);
const salaryCents = cents.positive('Salário deve ser maior que zero');

export const createEmployeeSchema = z.object({
  name,
  position,
  phone: optionalText(LIMITS.phone),
  document: optionalText(LIMITS.document),
  hiredAt: isoDate,
  salaryCents,
  userId: z.string().uuid().optional(),
});
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

// Employees are never deleted: deactivate with `active = false` (and set terminatedAt).
export const updateEmployeeSchema = z
  .object({
    name: name.optional(),
    position: position.optional(),
    phone: optionalText(LIMITS.phone),
    document: optionalText(LIMITS.document),
    active: z.boolean().optional(),
    terminatedAt: isoDate.nullish(),
    userId: z.string().uuid().nullish(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Informe ao menos um campo');
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const changeSalarySchema = z.object({ salaryCents });
export type ChangeSalaryInput = z.infer<typeof changeSalarySchema>;

export const employeeSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  position: z.string(),
  phone: z.string().nullable(),
  document: z.string().nullable(),
  hiredAt: isoDate,
  terminatedAt: isoDate.nullable(),
  active: z.boolean(),
  userId: z.string().uuid().nullable(),
  currentSalaryCents: cents,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Employee = z.infer<typeof employeeSchema>;

export const employeeSalaryHistorySchema = z.object({
  id: z.string().uuid(),
  employeeId: z.string().uuid(),
  salaryCents: cents,
  effectiveFrom: z.string(),
  changedBy: z.object({ id: z.string().uuid(), name: z.string() }),
});
export type EmployeeSalaryHistory = z.infer<typeof employeeSalaryHistorySchema>;
