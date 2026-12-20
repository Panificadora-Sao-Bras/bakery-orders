import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AccountCategory,
  CompanyAccount,
  CreateAccountCategoryInput,
  CreateCompanyAccountInput,
  PatrimonySummary,
  UpdateAccountCategoryInput,
  UpdateCompanyAccountInput,
} from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['company-accounts'] as const;
const categoriesKey = ['account-categories'] as const;

export const useCompanyAccounts = (settled?: boolean) =>
  useQuery({
    queryKey: [...baseKey, 'list', { settled }],
    queryFn: () =>
      api<CompanyAccount[]>(`/company-accounts${qs({ settled: settled?.toString() })}`),
  });

export const useCompanyAccount = (id: string) =>
  useQuery({
    queryKey: [...baseKey, id],
    queryFn: () => api<CompanyAccount>(`/company-accounts/${id}`),
  });

export const usePatrimonySummary = () =>
  useQuery({
    queryKey: [...baseKey, 'summary'],
    queryFn: () => api<PatrimonySummary>('/company-accounts/summary'),
  });

export const useAccountCategories = (inactive = false) =>
  useQuery({
    queryKey: [...categoriesKey, { inactive }],
    queryFn: () =>
      api<AccountCategory[]>(
        `/company-accounts/categories${qs({ inactive: inactive || undefined })}`,
      ),
  });

export function useCreateCompanyAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateCompanyAccountInput) =>
      api<CompanyAccount>('/company-accounts', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useUpdateCompanyAccount(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: UpdateCompanyAccountInput) =>
      api<CompanyAccount>(`/company-accounts/${id}`, { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useCreateAccountCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateAccountCategoryInput) =>
      api<AccountCategory>('/company-accounts/categories', {
        method: 'POST',
        body: JSON.stringify(d),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: categoriesKey }),
  });
}

export function useUpdateAccountCategory(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: UpdateAccountCategoryInput) =>
      api<AccountCategory>(`/company-accounts/categories/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(d),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: categoriesKey }),
  });
}
