import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AlterarPrecoInput,
  AtualizarProdutoInput,
  CriarProdutoInput,
  Produto,
  ProdutoPreco,
} from '@pedidos/shared';
import { api, qs } from '@/lib/api';

const chave = ['produtos'] as const;

export const useProdutos = (inativos = false) =>
  useQuery({
    queryKey: [...chave, 'lista', { inativos }],
    queryFn: () => api<Produto[]>(`/produtos${qs({ inativos: inativos || undefined })}`),
  });

export const useProduto = (id: string) =>
  useQuery({ queryKey: [...chave, id], queryFn: () => api<Produto>(`/produtos/${id}`) });

export const useHistoricoPrecos = (id: string, habilitado: boolean) =>
  useQuery({
    queryKey: [...chave, id, 'precos'],
    queryFn: () => api<ProdutoPreco[]>(`/produtos/${id}/precos`),
    enabled: habilitado,
  });

export function useCriarProduto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CriarProdutoInput) =>
      api<Produto>('/produtos', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}

export function useAtualizarProduto(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: AtualizarProdutoInput) =>
      api<Produto>(`/produtos/${id}`, { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}

export function useAlterarPreco(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: AlterarPrecoInput) =>
      api<Produto>(`/produtos/${id}/precos`, { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}
