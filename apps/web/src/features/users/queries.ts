import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UpdateUserInput, CreateUserInput, User } from '@orders/shared';
import { api } from '@/lib/api';

const baseKey = ['users'] as const;

export const useUsers = (inactive: boolean) =>
  useQuery({
    queryKey: [...baseKey, { inactive }],
    queryFn: () => api<User[]>(`/users?inactive=${inactive}`),
  });

export const useUser = (id: string) =>
  useQuery({ queryKey: [...baseKey, id], queryFn: () => api<User>(`/users/${id}`) });

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateUserInput) =>
      api<User>('/users', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useUpdateUser(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateUserInput) =>
      api<User>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}
