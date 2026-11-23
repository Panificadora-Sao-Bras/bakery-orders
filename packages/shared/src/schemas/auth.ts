import { z } from 'zod';
import { PapelEnum } from '../enums';

export const loginSchema = z.object({
  login: z.string().trim().min(1, 'Informe o login'),
  senha: z.string().min(1, 'Informe a senha'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const usuarioAutenticadoSchema = z.object({
  id: z.string().uuid(),
  nome: z.string(),
  login: z.string(),
  papel: PapelEnum,
});
export type UsuarioAutenticado = z.infer<typeof usuarioAutenticadoSchema>;

export const loginRespostaSchema = z.object({
  accessToken: z.string(),
  usuario: usuarioAutenticadoSchema,
});
export type LoginResposta = z.infer<typeof loginRespostaSchema>;
