import { z } from 'zod';
import { isoDate } from './common';

export const auditFiltersSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  entity: z.string().max(40).optional(),
  /** Exact action (e.g. payment.void). */
  action: z.string().max(40).optional(),
  /** Free text: user login or action. */
  q: z.string().trim().max(60).optional(),
  from: isoDate.optional(), // day of the entry >=
  to: isoDate.optional(), // day of the entry <=
  /** Column to sort by (table headers) and direction. Default: most recent first. */
  sortBy: z.enum(['when', 'who', 'what']).default('when'),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});
export type AuditFilters = z.infer<typeof auditFiltersSchema>;

export interface AuditEntry {
  id: string;
  createdAt: string;
  userLogin: string | null;
  /** e.g. customer.update, payment.void, auth.login_failed */
  action: string;
  entity: string | null;
  entityId: string | null;
  /** Ids, counts and field NAMES only; never the personal data itself. */
  details: Record<string, unknown> | null;
}

export interface AuditPage {
  items: AuditEntry[];
  total: number;
  page: number;
  pageSize: number;
}
