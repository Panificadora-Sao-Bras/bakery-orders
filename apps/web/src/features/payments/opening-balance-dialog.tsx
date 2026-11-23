import { useState } from 'react';
import { toast } from 'sonner';
import { createOpeningBalanceSchema } from '@orders/shared';
import { MoneyInput } from '@/components/shared/money-input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldError, Input, Textarea, RequiredLegend } from '@/components/ui/input';
import { todayISO } from '@/lib/format';
import { useCreateOpeningBalance } from './queries';

function OpeningBalanceForm({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const create = useCreateOpeningBalance();
  const [amount, setAmount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(todayISO);
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string>();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = createOpeningBalanceSchema.safeParse({
      customerId,
      amountCents: amount,
      referenceDate,
      dueDate: dueDate || null,
      notes,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os campos');
      return;
    }
    setError(undefined);
    create.mutate(parsed.data, {
      onSuccess: () => {
        toast.success('Saldo anterior lançado');
        onClose();
      },
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor da dívida" required htmlFor="ob-amount" className="sm:col-span-2">
          <MoneyInput
            id="ob-amount"
            value={amount}
            onChange={(v) => {
              setAmount(v);
              setError(undefined);
            }}
          />
        </Field>
        <Field
          label="Dívida até"
          required
          htmlFor="ob-reference"
          hint="Data a que o valor se refere (ex.: dia anterior ao início do sistema)"
        >
          <Input
            id="ob-reference"
            type="date"
            value={referenceDate}
            onChange={(e) => setReferenceDate(e.target.value)}
          />
        </Field>
        <Field label="Vencimento" htmlFor="ob-due" hint="Opcional">
          <Input
            id="ob-due"
            type="date"
            value={dueDate}
            min={referenceDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </Field>
        <Field label="Observação" htmlFor="ob-notes" className="sm:col-span-2">
          <Textarea
            id="ob-notes"
            rows={2}
            placeholder="Opcional: de que período é essa dívida"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </div>
      <FieldError message={error ?? create.error?.message} />
      <RequiredLegend />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={create.isPending || amount <= 0}>
          {create.isPending ? 'Lançando…' : 'Lançar saldo anterior'}
        </Button>
      </div>
    </form>
  );
}

/** One entry with the total owed from before the system; it is not revenue for the period. */
export function OpeningBalanceDialog({
  open,
  onClose,
  customerId,
  customerName,
}: {
  open: boolean;
  onClose: () => void;
  customerId: string;
  customerName?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <div className="flex flex-col gap-1 pr-6">
          <DialogTitle>Lançar saldo anterior</DialogTitle>
          <DialogDescription>
            {customerName ? `${customerName} · ` : ''}
            dívida de antes do sistema, em um único valor. Não conta como faturamento.
          </DialogDescription>
        </div>
        {open && <OpeningBalanceForm customerId={customerId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
