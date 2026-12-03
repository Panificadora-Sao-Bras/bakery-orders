import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Dashboard, Metrics, ReceivableAging, Receivables } from '@orders/shared';
import { api, qs } from '@/lib/api';

export interface PeriodFilter {
  from: string;
  to: string;
  customerIds: string[];
  /** "Tudo": from the first order/payment up to `to` (the server finds the start). */
  all?: boolean;
}

export const reportParams = (f: PeriodFilter) =>
  qs({
    from: f.from,
    to: f.to,
    customerIds: f.customerIds.join(','),
    all: f.all ? 'true' : undefined,
  });

export const useDashboard = (f: PeriodFilter) =>
  useQuery({
    queryKey: ['reports', 'dashboard', f],
    queryFn: () => api<Dashboard>(`/reports/dashboard${reportParams(f)}`),
    placeholderData: keepPreviousData,
  });

/** Open balance TODAY (not period-based): only the customers filter applies. */
export const useReceivables = (customerIds: string[], enabled: boolean) =>
  useQuery({
    queryKey: ['reports', 'receivables', customerIds],
    queryFn: () =>
      api<Receivables>(`/reports/receivables${qs({ customerIds: customerIds.join(',') })}`),
    enabled,
  });

/** Open balance TODAY by age of the open orders; only the customers filter applies. */
export const useReceivableAging = (customerIds: string[]) =>
  useQuery({
    queryKey: ['reports', 'aging', customerIds],
    queryFn: () =>
      api<ReceivableAging>(`/reports/aging${qs({ customerIds: customerIds.join(',') })}`),
  });

/** Comparison with the previous period, weekly rhythm, cash health and customers at risk. */
export const useMetrics = (f: PeriodFilter) =>
  useQuery({
    queryKey: ['reports', 'metrics', f],
    queryFn: () => api<Metrics>(`/reports/metrics${reportParams(f)}`),
    placeholderData: keepPreviousData,
  });
