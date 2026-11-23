import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AtualizarClienteInput, Cliente, CriarClienteInput } from '@pedidos/shared';
import { api, qs } from '@/lib/api';

const chave = ['clientes'] as const;

export const useClientes = (busca = '', inativos = false) =>
  useQuery({
    queryKey: [...chave, 'lista', { busca, inativos }],
    queryFn: () =>
      api<Cliente[]>(
        `/clientes${qs({ q: busca.trim() || undefined, inativos: inativos || undefined })}`,
      ),
  });

export const useCliente = (id: string) =>
  useQuery({ queryKey: [...chave, id], queryFn: () => api<Cliente>(`/clientes/${id}`) });

export function useCriarCliente() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CriarClienteInput) =>
      api<Cliente>('/clientes', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}

export function useAtualizarCliente(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: AtualizarClienteInput) =>
      api<Cliente>(`/clientes/${id}`, { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: chave }),
  });
}
