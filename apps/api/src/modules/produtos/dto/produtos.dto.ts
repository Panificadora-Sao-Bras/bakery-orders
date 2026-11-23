import { createZodDto } from 'nestjs-zod';
import { alterarPrecoSchema, atualizarProdutoSchema, criarProdutoSchema } from '@pedidos/shared';

export class CriarProdutoDto extends createZodDto(criarProdutoSchema) {}
export class AtualizarProdutoDto extends createZodDto(atualizarProdutoSchema) {}
export class AlterarPrecoDto extends createZodDto(alterarPrecoSchema) {}
