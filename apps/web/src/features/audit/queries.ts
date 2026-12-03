import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { AuditPage } from '@orders/shared';
import { api, qs } from '@/lib/api';

export interface AuditQuery {
  page: number;
  sort: { key: string; dir: string };
  q?: string;
  action?: string;
  from?: string;
  to?: string;
}

export const useAudit = ({ page, sort, ...filters }: AuditQuery) =>
  useQuery({
    queryKey: ['audit', page, sort.key, sort.dir, filters],
    queryFn: () =>
      api<AuditPage>(
        `/audit${qs({ page, pageSize: 15, sortBy: sort.key, sortDir: sort.dir, ...filters })}`,
      ),
    placeholderData: keepPreviousData,
  });
