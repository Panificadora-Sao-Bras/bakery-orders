import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateOrderInput,
  OrderFilters,
  OrderPage,
  Order,
  DeliveryStatus,
  PaymentStatus,
} from '@orders/shared';
import { api, qs } from '@/lib/api';

const baseKey = ['orders'] as const;

export type ListFilters = Partial<Omit<OrderFilters, 'page' | 'pageSize'>> & {
  page?: number;
  pageSize?: number;
};

export const useOrders = (f: ListFilters) =>
  useQuery({
    queryKey: [...baseKey, 'list', f],
    queryFn: () => api<OrderPage>(`/orders${qs(f)}`),
    placeholderData: keepPreviousData,
  });

export const useOrder = (id: string) =>
  useQuery({ queryKey: [...baseKey, id], queryFn: () => api<Order>(`/orders/${id}`) });

export function useCreateOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: CreateOrderInput) =>
      api<Order>('/orders', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: baseKey });
      void qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

function useUpdateStatus<T>(id: string, suffix: 'delivery' | 'payment') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: T) =>
      api<Order>(`/orders/${id}/${suffix}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: baseKey });
      void qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export const useUpdateDelivery = (id: string) =>
  useUpdateStatus<{ deliveryStatus: DeliveryStatus }>(id, 'delivery');
export const useUpdatePayment = (id: string) =>
  useUpdateStatus<{ paymentStatus: PaymentStatus }>(id, 'payment');
