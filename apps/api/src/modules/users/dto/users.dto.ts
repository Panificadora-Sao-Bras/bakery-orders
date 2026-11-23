import { createZodDto } from 'nestjs-zod';
import { createUserSchema, updateUserSchema } from '@orders/shared';

export class CreateUserDto extends createZodDto(createUserSchema) {}
export class UpdateUserDto extends createZodDto(updateUserSchema) {}
