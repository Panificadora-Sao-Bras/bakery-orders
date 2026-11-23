import { createZodDto } from 'nestjs-zod';
import { loginSchema } from '@orders/shared';

export class LoginDto extends createZodDto(loginSchema) {}
