import { createZodDto } from 'nestjs-zod';
import { atualizarUsuarioSchema, criarUsuarioSchema } from '@pedidos/shared';

export class CriarUsuarioDto extends createZodDto(criarUsuarioSchema) {}
export class AtualizarUsuarioDto extends createZodDto(atualizarUsuarioSchema) {}
