import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CriarPedidoInput,
  FiltrosPedidos,
  PaginaPedidos,
  Pedido,
  StatusEntrega,
  StatusPagamento,
} from '@pedidos/shared';
import { api, qs } from '@/lib/api';

const chave = ['pedidos'] as const;

export type FiltrosLista = Partial<Omit<FiltrosPedidos, 'page' | 'pageSize'>> & {
  page?: number;
  pageSize?: number;
};

export const usePedidos = (f: FiltrosLista) =>
  useQuery({
    queryKey: [...chave, 'lista', f],
    queryFn: () => api<PaginaPedidos>(`/pedidos${qs(f)}`),
    placeholderData: keepPreviousData,
  });

export const usePedido = (id: string) =>
  useQuery({ queryKey: [...chave, id], queryFn: () => api<Pedido>(`/pedidos/${id}`) });

export function useCriarPedido() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CriarPedidoInput) =>
      api<Pedido>('/pedidos', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chave });
      void qc.invalidateQueries({ queryKey: ['relatorios'] });
    },
  });
}

function useAtualizarStatus<T>(id: string, sufixo: 'entrega' | 'pagamento') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (corpo: T) =>
      api<Pedido>(`/pedidos/${id}/${sufixo}`, { method: 'PATCH', body: JSON.stringify(corpo) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: chave });
      void qc.invalidateQueries({ queryKey: ['relatorios'] });
    },
  });
}

export const useAtualizarEntrega = (id: string) =>
  useAtualizarStatus<{ statusEntrega: StatusEntrega }>(id, 'entrega');
export const useAtualizarPagamento = (id: string) =>
  useAtualizarStatus<{ statusPagamento: StatusPagamento }>(id, 'pagamento');
