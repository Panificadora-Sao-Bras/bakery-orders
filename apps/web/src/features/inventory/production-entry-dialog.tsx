import { useState } from 'react';
import { toast } from 'sonner';
import type { InventoryItem } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldError, Input, Select } from '@/components/ui/input';
import { qty, todayISO } from '@/lib/format';
import { useCreateProductionEntry } from './queries';

function ProductionEntryForm({ items, onClose }: { items: InventoryItem[]; onClose: () => void }) {
  const create = useCreateProductionEntry();
  const [productId, setProductId] = useState(items[0]?.productId ?? '');
  const [date, setDate] = useState(todayISO);
  const [quantity, setQuantity] = useState('');
  const [error, setError] = useState<string>();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    const quantityProduced = Number(quantity.replace(',', '.'));
    if (!productId || !Number.isFinite(quantityProduced) || quantityProduced <= 0) {
      setError('Selecione o produto e informe uma quantidade válida');
      return;
    }
    create.mutate(
      { productId, date, quantityProduced },
      {
        onSuccess: () => {
          toast.success('Produção registrada');
          onClose();
        },
        onError: (err) => setError(err.message),
      },
    );
  }

  const selected = items.find((i) => i.productId === productId);

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Produto" required htmlFor="production-product">
        <Select
          id="production-product"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
        >
          {items.map((i) => (
            <option key={i.productId} value={i.productId}>
              {i.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Data" required htmlFor="production-date">
        <DatePicker id="production-date" value={date} onChange={setDate} />
      </Field>
      <Field
        label="Quantidade produzida"
        required
        htmlFor="production-quantity"
        hint={
          selected ? `Em estoque hoje: ${qty(selected.stockOnHand)} ${selected.unit}` : undefined
        }
      >
        <Input
          id="production-quantity"
          inputMode="decimal"
          placeholder="Ex.: 20"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          autoFocus
        />
      </Field>
      <FieldError message={error} />
      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={create.isPending}>
          {create.isPending ? 'Salvando…' : 'Lançar'}
        </Button>
      </div>
    </form>
  );
}

/** "Lançar produção": registers today's (or another date's) output of one product. */
export function ProductionEntryDialog({
  items,
  open,
  onClose,
}: {
  items: InventoryItem[];
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogTitle>Lançar produção</DialogTitle>
        <DialogDescription>
          Registra quantas bolsas de um produto foram produzidas num dia.
        </DialogDescription>
        {open && <ProductionEntryForm items={items} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
