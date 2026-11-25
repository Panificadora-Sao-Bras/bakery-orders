import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { AuditPage } from '@orders/shared';
import { api, qs } from '@/lib/api';

export const useAudit = (page: number) =>
  useQuery({
    queryKey: ['audit', page],
    queryFn: () => api<AuditPage>(`/audit${qs({ page, pageSize: 15 })}`),
    placeholderData: keepPreviousData,
  });
