import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateProductionEntryInput, InventoryItem, ProductionEntry } from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['inventory'] as const;
const entriesKey = ['production-entries'] as const;

export const useInventory = () =>
  useQuery({ queryKey: baseKey, queryFn: () => api<InventoryItem[]>('/inventory') });

export const useProductionEntries = (productId?: string) =>
  useQuery({
    queryKey: [...entriesKey, { productId }],
    queryFn: () => api<ProductionEntry[]>(`/inventory/entries${qs({ productId })}`),
  });

export function useCreateProductionEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateProductionEntryInput) =>
      api<ProductionEntry>('/inventory/entries', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: baseKey });
      void qc.invalidateQueries({ queryKey: entriesKey });
    },
  });
}
