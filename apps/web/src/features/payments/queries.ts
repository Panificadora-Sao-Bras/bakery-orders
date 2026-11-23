import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateOpeningBalanceInput, CreatePaymentInput, Order, Payment } from '@orders/shared';
import { api } from '@/lib/api';

/** Money movements change balances everywhere: customers, orders, reports and payments. */
function useRefreshAfterPayment() {
  const qc = useQueryClient();
  return () => {
    for (const key of ['customers', 'orders', 'reports', 'payments']) {
      void qc.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useCreatePayment() {
  const refresh = useRefreshAfterPayment();
  return useMutation({
    mutationFn: (d: CreatePaymentInput) =>
      api<Payment>('/payments', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: refresh,
  });
}

export function useVoidPayment() {
  const refresh = useRefreshAfterPayment();
  return useMutation({
    mutationFn: (id: string) => api<Payment>(`/payments/${id}/void`, { method: 'POST' }),
    onSuccess: refresh,
  });
}

export function useCreateOpeningBalance() {
  const refresh = useRefreshAfterPayment();
  return useMutation({
    mutationFn: (d: CreateOpeningBalanceInput) =>
      api<Order>('/orders/opening-balance', { method: 'POST', body: JSON.stringify(d) }),
    onSuccess: refresh,
  });
}
