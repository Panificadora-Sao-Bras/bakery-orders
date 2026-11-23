import { createZodDto } from 'nestjs-zod';
import { atualizarClienteSchema, criarClienteSchema } from '@pedidos/shared';

export class CriarClienteDto extends createZodDto(criarClienteSchema) {}
export class AtualizarClienteDto extends createZodDto(atualizarClienteSchema) {}
