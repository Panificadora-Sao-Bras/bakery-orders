import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { AuditPage } from '@orders/shared';
import { api, qs } from '@/lib/api';

export const useAudit = (page: number, sort: { key: string; dir: string }) =>
  useQuery({
    queryKey: ['audit', page, sort.key, sort.dir],
    queryFn: () =>
      api<AuditPage>(`/audit${qs({ page, pageSize: 15, sortBy: sort.key, sortDir: sort.dir })}`),
    placeholderData: keepPreviousData,
  });
