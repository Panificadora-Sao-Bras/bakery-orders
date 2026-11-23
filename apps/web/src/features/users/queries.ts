import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AtualizarUsuarioInput, CriarUsuarioInput, Usuario } from '@pedidos/shared';
import { api } from '@/lib/api';

const chave = ['usuarios'] as const;

export const useUsuarios = (inativos: boolean) =>
  useQuery({
    queryKey: [...chave, { inativos }],
    queryFn: () => api<Usuario[]>(`/usuarios?inativos=${inativos}`),
  });

export const useUsuario = (id: string) =>
  useQuery({ queryKey: [...chave, id], queryFn: () => api<Usuario>(`/usuarios/${id}`) });

export function useCriarUsuario() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: CriarUsuarioInput) =>
      api<Usuario>('/usuarios', { method: 'POST', body: JSON.stringify(dados) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}

export function useAtualizarUsuario(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dados: AtualizarUsuarioInput) =>
      api<Usuario>(`/usuarios/${id}`, { method: 'PATCH', body: JSON.stringify(dados) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}
