import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChangeSalaryInput,
  CreateEmployeeInput,
  Employee,
  EmployeeSalaryHistory,
  UpdateEmployeeInput,
} from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['employees'] as const;

export const useEmployees = (inactive = false) =>
  useQuery({
    queryKey: [...baseKey, 'list', { inactive }],
    queryFn: () => api<Employee[]>(`/employees${qs({ inactive: inactive || undefined })}`),
  });

export const useEmployee = (id: string) =>
  useQuery({ queryKey: [...baseKey, id], queryFn: () => api<Employee>(`/employees/${id}`) });

export const useSalaryHistory = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: [...baseKey, id, 'salary-history'],
    queryFn: () => api<EmployeeSalaryHistory[]>(`/employees/${id}/salary-history`),
    enabled,
  });

export function useCreateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateEmployeeInput) =>
      api<Employee>('/employees', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useUpdateEmployee(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: UpdateEmployeeInput) =>
      api<Employee>(`/employees/${id}`, { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useChangeSalary(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: ChangeSalaryInput) =>
      api<Employee>(`/employees/${id}/salary-history`, { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}
