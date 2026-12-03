import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ClientStatement,
  UpdateCustomerInput,
  Customer,
  CreateCustomerInput,
  CustomerInsights,
  CustomerStatement,
} from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['customers'] as const;

export type CustomerStatus = 'active' | 'inactive' | 'all';

/** `status` only applies to ADMIN: the API always returns just the active ones to deliverers. */
export const useCustomers = (search = '', status: CustomerStatus = 'active') =>
  useQuery({
    queryKey: [...baseKey, 'list', { search, status }],
    queryFn: () => api<Customer[]>(`/customers${qs({ q: search.trim() || undefined, status })}`),
  });

export const useCustomer = (id: string) =>
  useQuery({ queryKey: [...baseKey, id], queryFn: () => api<Customer>(`/customers/${id}`) });

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateCustomerInput) =>
      api<Customer>('/customers', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useUpdateCustomer(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: UpdateCustomerInput) =>
      api<Customer>(`/customers/${id}`, { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

/** Open balance, open orders and latest payments of one customer. */
export const useCustomerStatement = (id: string, enabled = true) =>
  useQuery({
    queryKey: [...baseKey, id, 'statement'],
    queryFn: () => api<CustomerStatement>(`/customers/${id}/statement`),
    enabled,
  });

/** Totals, rhythm, monthly series and product mix of one customer. */
export const useCustomerInsights = (id: string) =>
  useQuery({
    queryKey: [...baseKey, id, 'insights'],
    queryFn: () => api<CustomerInsights>(`/customers/${id}/insights`),
  });

/** Customer-facing statement for a period (screen, PNG and WhatsApp text). */
export const useClientStatement = (customerId: string, from: string, to: string) =>
  useQuery({
    queryKey: [...baseKey, customerId, 'client-statement', from, to],
    queryFn: () =>
      api<ClientStatement>(`/reports/customer-statement${qs({ customerId, from, to })}`),
    enabled: !!from && !!to && from <= to,
  });

/** LGPD: removes what identifies the customer (irreversible); orders and payments stay. */
export function useAnonymizeCustomer(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Customer>(`/customers/${id}/anonymize`, { method: 'POST' }),
    onSuccess: () => {
      for (const key of ['customers', 'orders', 'payments', 'reports', 'audit']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
