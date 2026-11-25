import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Dashboard, Receivables } from '@orders/shared';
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
