import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Dashboard } from '@pedidos/shared';
import { api, qs } from '@/lib/api';

export interface FiltroPeriodo {
  de: string;
  ate: string;
  clienteIds: string[];
}

export const paramsRelatorio = (f: FiltroPeriodo) =>
  qs({ de: f.de, ate: f.ate, clienteIds: f.clienteIds.join(',') });

export const useDashboard = (f: FiltroPeriodo) =>
  useQuery({
    queryKey: ['relatorios', 'dashboard', f],
    queryFn: () => api<Dashboard>(`/relatorios/dashboard${paramsRelatorio(f)}`),
    placeholderData: keepPreviousData,
  });
