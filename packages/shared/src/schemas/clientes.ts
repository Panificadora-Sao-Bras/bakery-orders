import { z } from 'zod';
import { textoOpcional } from './comum';

const nome = z.string().trim().min(2, 'Nome muito curto').max(160);

/** CPF ou CNPJ: guarda só dígitos. '' vira null. */
const documento = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ''))
  .refine((v) => v === '' || v.length === 11 || v.length === 14, 'CPF (11) ou CNPJ (14 dígitos)')
  .transform((v) => (v === '' ? null : v))
  .nullish();

export const criarClienteSchema = z.object({
  nome,
  documento,
  telefone: textoOpcional(30),
  endereco: textoOpcional(300),
  observacoes: textoOpcional(500),
});
export type CriarClienteInput = z.infer<typeof criarClienteSchema>;

export const atualizarClienteSchema = z
  .object({
    nome: nome.optional(),
    documento,
    telefone: textoOpcional(30),
    endereco: textoOpcional(300),
    observacoes: textoOpcional(500),
    ativo: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), 'Informe ao menos um campo');
export type AtualizarClienteInput = z.infer<typeof atualizarClienteSchema>;

export const clienteSchema = z.object({
  id: z.string().uuid(),
  nome: z.string(),
  documento: z.string().nullable(),
  telefone: z.string().nullable(),
  endereco: z.string().nullable(),
  observacoes: z.string().nullable(),
  ativo: z.boolean(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
});
export type Cliente = z.infer<typeof clienteSchema>;
