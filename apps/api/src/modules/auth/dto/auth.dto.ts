import { createZodDto } from 'nestjs-zod';
import { loginSchema } from '@pedidos/shared';

export class LoginDto extends createZodDto(loginSchema) {}
