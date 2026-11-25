import { useMemo, useState } from 'react';
import { FileSpreadsheet, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import type { Customer, ImportCommitResult } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/input';
import { useProducts } from '@/features/products/queries';
import { useCommitImport, usePreviewImport } from './queries';
import { SheetCard } from './sheet-card';
import { analyze, initialState, toCommit, type SheetState } from './sheet-model';

const fold = (v: string) =>
  v.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Spreadsheet import for ONE customer (lives in the customer's "Gerência" tab).
 * Upload -> review everything -> import. Nothing is written until "Importar esta aba".
 */
export function CustomerImport({ customer }: { customer: Customer }) {
  const preview = usePreviewImport();
  const commit = useCommitImport();
  const { data: products } = useProducts();
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<SheetState[] | null>(null);
  const [selected, setSelected] = useState(-1);
  const [result, setResult] = useState<ImportCommitResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products ?? []) map.set(p.id, p.name);
    for (const s of sheets ?? []) {
      for (const c of s.preview.products) {
        if (c.productId && c.productName) map.set(c.productId, c.productName);
      }
    }
    return (id: string) => map.get(id) ?? 'Produto';
  }, [products, sheets]);

  function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setFailure(null);
    preview.mutate(
      { file, customerId: customer.id },
      {
        onSuccess: (data) => {
          const ok = data.sheets.filter((s) => s.recognized);
          setSheets(ok.map((s) => initialState(s, customer)));
          // One tab: take it. Several: pre-select the one with this customer's name.
          const byName = ok.findIndex(
            (s) => s.customerName && fold(s.customerName) === fold(customer.name),
          );
          setSelected(ok.length === 1 ? 0 : byName);
          if (ok.length === 0) toast.error('Nenhuma aba no formato esperado.');
        },
        onError: (e) => {
          setSheets(null);
          toast.error(e.message);
        },
      },
    );
  }

  async function importSelected() {
    const state = sheets?.[selected];
    if (!state) return;
    setFailure(null);
    try {
      const r = await commit.mutateAsync(toCommit(state, analyze(state, names)));
      setResult(r);
      toast.success('Planilha importada');
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Não foi possível importar');
    }
  }

  const current = sheets?.[selected];

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="text-primary size-4" /> Importar planilha
          </CardTitle>
          <CardDescription>
            Traz o histórico de {customer.name} de uma planilha de controle (.xlsx ou .csv). Você
            revisa tudo antes de gravar.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="outline" disabled={preview.isPending}>
              <label className="cursor-pointer">
                {preview.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
                {preview.isPending ? 'Lendo…' : 'Escolher arquivo'}
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  className="sr-only"
                  onChange={(e) => {
                    onFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </Button>
            <span className="text-muted-foreground text-sm">
              {fileName || 'Nenhum arquivo selecionado. Nada é gravado até você confirmar.'}
            </span>
          </div>

          {sheets && sheets.length > 1 && (
            <Field
              label="Aba da planilha"
              hint="O arquivo tem várias abas (uma por cliente). Escolha a deste cliente."
              className="max-w-md"
            >
              <Select value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
                <option value={-1}>Selecione a aba…</option>
                {sheets.map((s, i) => (
                  <option key={i} value={i}>
                    {s.preview.sheetName}
                    {s.preview.customerName ? ` (cliente: ${s.preview.customerName})` : ''}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {result && (
            <p className="text-success text-sm font-medium">
              Importação concluída: {result.ordersCreated} pedidos, {result.paymentsCreated}{' '}
              pagamentos{result.openingBalanceCreated ? ' e saldo anterior' : ''}.
            </p>
          )}
        </CardContent>
      </Card>

      {current && !result && (
        <SheetCard
          state={current}
          onChange={(next) =>
            setSheets((prev) => prev?.map((x, k) => (k === selected ? next : x)) ?? prev)
          }
          productName={names}
          failure={failure ?? undefined}
          importing={commit.isPending}
          onImport={() => void importSelected()}
          lockedCustomerName={customer.name}
        />
      )}
    </>
  );
}
