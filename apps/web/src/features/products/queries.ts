import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChangePriceInput,
  UpdateProductInput,
  CreateProductInput,
  Product,
  ProductPrice,
} from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['products'] as const;

export const useProducts = (inactive = false) =>
  useQuery({
    queryKey: [...baseKey, 'list', { inactive }],
    queryFn: () => api<Product[]>(`/products${qs({ inactive: inactive || undefined })}`),
  });

export const useProduct = (id: string) =>
  useQuery({ queryKey: [...baseKey, id], queryFn: () => api<Product>(`/products/${id}`) });

export const usePriceHistory = (id: string, enabled: boolean) =>
  useQuery({
    queryKey: [...baseKey, id, 'prices'],
    queryFn: () => api<ProductPrice[]>(`/products/${id}/prices`),
    enabled: enabled,
  });

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateProductInput) =>
      api<Product>('/products', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useUpdateProduct(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: UpdateProductInput) =>
      api<Product>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}

export function useChangePrice(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: ChangePriceInput) =>
      api<Product>(`/products/${id}/prices`, { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: baseKey }),
  });
}
