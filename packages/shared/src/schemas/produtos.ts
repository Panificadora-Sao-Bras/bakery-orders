import { z } from 'zod';
import { centavos, textoOpcional } from './comum';

const nome = z.string().trim().min(2, 'Nome muito curto').max(120);
const unidade = z.string().trim().toUpperCase().min(1).max(10);
const precoCentavos = z
  .number()
  .int('Informe o preço em centavos')
  .positive('Preço deve ser maior que zero');

export const criarProdutoSchema = z.object({
  nome,
  descricao: textoOpcional(300),
  unidade: unidade.default('UN'),
  precoCentavos,
});
export type CriarProdutoInput = z.infer<typeof criarProdutoSchema>;

// Preço NÃO muda aqui: use alterarPrecoSchema (gera histórico).
export const atualizarProdutoSchema = z
  .object({
    nome: nome.optional(),
    descricao: textoOpcional(300),
    unidade: unidade.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Informe ao menos um campo');
export type AtualizarProdutoInput = z.infer<typeof atualizarProdutoSchema>;

export const alterarPrecoSchema = z.object({ precoCentavos });
export type AlterarPrecoInput = z.infer<typeof alterarPrecoSchema>;

export const produtoSchema = z.object({
  id: z.string().uuid(),
  nome: z.string(),
  descricao: z.string().nullable(),
  unidade: z.string(),
  precoAtualCentavos: centavos,
  ativo: z.boolean(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
});
export type Produto = z.infer<typeof produtoSchema>;

export const produtoPrecoSchema = z.object({
  id: z.string().uuid(),
  produtoId: z.string().uuid(),
  precoCentavos: centavos,
  vigenteDesde: z.string(),
  alteradoPor: z.object({ id: z.string().uuid(), nome: z.string() }),
});
export type ProdutoPreco = z.infer<typeof produtoPrecoSchema>;
