import { z } from 'zod';
import { PapelEnum } from '../enums';

const nome = z.string().trim().min(2, 'Nome muito curto').max(120);
const login = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Mínimo 3 caracteres')
  .max(40)
  .regex(/^[a-z0-9._-]+$/, 'Use letras minúsculas, números, ponto, hífen ou underline');
const senha = z.string().min(6, 'Mínimo 6 caracteres').max(100);

export const criarUsuarioSchema = z.object({
  nome,
  login,
  senha,
  papel: PapelEnum.default('ENTREGADOR'),
});
export type CriarUsuarioInput = z.infer<typeof criarUsuarioSchema>;

// Usuários não são excluídos: desativar com `ativo = false`.
export const atualizarUsuarioSchema = z
  .object({
    nome: nome.optional(),
    papel: PapelEnum.optional(),
    ativo: z.boolean().optional(),
    senha: senha.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Informe ao menos um campo');
export type AtualizarUsuarioInput = z.infer<typeof atualizarUsuarioSchema>;

export const usuarioSchema = z.object({
  id: z.string().uuid(),
  nome: z.string(),
  login: z.string(),
  papel: PapelEnum,
  ativo: z.boolean(),
  criadoEm: z.string(),
  atualizadoEm: z.string(),
});
export type Usuario = z.infer<typeof usuarioSchema>;
