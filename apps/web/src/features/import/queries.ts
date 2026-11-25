import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ImportCommitInput, ImportCommitResult, ImportPreview } from '@orders/shared';
import { api } from '@/lib/api';

/** Reads and validates the file on the server. Nothing is written. */
export const usePreviewImport = () =>
  useMutation({
    mutationFn: ({ file, customerId }: { file: File; customerId?: string }) => {
      const body = new FormData();
      body.append('file', file);
      // Pins the match, opening-balance and duplicate checks to this customer.
      if (customerId) body.append('customerId', customerId);
      return api<ImportPreview>('/imports/spreadsheet/preview', { method: 'POST', body });
    },
  });

/** Writes ONE reviewed sheet (one customer). */
export function useCommitImport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: ImportCommitInput) =>
      api<ImportCommitResult>('/imports/spreadsheet/commit', {
        method: 'POST',
        body: JSON.stringify(d),
      }),
    onSuccess: () => {
      for (const key of ['orders', 'customers', 'payments', 'reports']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
