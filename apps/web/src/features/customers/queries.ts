import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  UpdateCustomerInput,
  Customer,
  CreateCustomerInput,
  CustomerStatement,
} from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['customers'] as const;

export const useCustomers = (search = '', inactive = false) =>
  useQuery({
    queryKey: [...baseKey, 'list', { search, inactive }],
    queryFn: () =>
      api<Customer[]>(
        `/customers${qs({ q: search.trim() || undefined, inactive: inactive || undefined })}`,
      ),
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
