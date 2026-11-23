import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Dashboard } from '@orders/shared';
import { api, qs } from '@/lib/api';

export interface PeriodFilter {
  from: string;
  to: string;
  customerIds: string[];
}

export const reportParams = (f: PeriodFilter) =>
  qs({ from: f.from, to: f.to, customerIds: f.customerIds.join(',') });

export const useDashboard = (f: PeriodFilter) =>
  useQuery({
    queryKey: ['reports', 'dashboard', f],
    queryFn: () => api<Dashboard>(`/reports/dashboard${reportParams(f)}`),
    placeholderData: keepPreviousData,
  });
