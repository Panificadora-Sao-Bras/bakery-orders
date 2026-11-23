import { useState } from 'react';
import { toast } from 'sonner';
import { createPaymentSchema, type OpenOrder, type ReceivedMethod } from '@orders/shared';
import { MoneyInput } from '@/components/shared/money-input';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, FieldError, Input, Select, Textarea, RequiredLegend } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useCustomerStatement } from '@/features/customers/queries';
import { brl, dateBR, todayISO } from '@/lib/format';
import { RECEIVED_METHOD_LABEL } from '@/lib/labels';
import { openOrderLabel, sumRemaining } from './order-label';
import { useCreatePayment } from './queries';

interface Distribution {
  order: OpenOrder;
  applied: number;
}

/** Same rule as the API: oldest first, never more than each order's remaining amount. */
function distribute(orders: OpenOrder[], amount: number): Distribution[] {
  const sorted = [...orders].sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  const result: Distribution[] = [];
  let left = amount;
  for (const order of sorted) {
    if (left <= 0) break;
    const applied = Math.min(left, order.remainingCents);
    result.push({ order, applied });
    left -= applied;
  }
  return result;
}

function PaymentForm({
  customerId,
  preselectedOrderIds,
  onClose,
}: {
  customerId: string;
  preselectedOrderIds: string[];
  onClose: () => void;
}) {
  const statement = useCustomerStatement(customerId);
  const create = useCreatePayment();

  const [amount, setAmount] = useState<number | null>(null);
  const [paidOn, setPaidOn] = useState(todayISO);
  const [method, setMethod] = useState<ReceivedMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [choosing, setChoosing] = useState(preselectedOrderIds.length > 0);
  const [selected, setSelected] = useState<string[]>(preselectedOrderIds);
  const [error, setError] = useState<string>();

  const open = statement.data?.openOrders ?? [];
  const targets =
    choosing && selected.length > 0 ? open.filter((o) => selected.includes(o.id)) : open;
  const max = sumRemaining(targets);
  // Until the user types, suggest the remaining amount of the pre-selected order(s).
  const shown = amount ?? (preselectedOrderIds.length > 0 ? max : 0);
  const preview = distribute(targets, Math.min(shown, max));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (shown > max) {
      setError(`O valor passa do saldo em aberto (${brl(max)}).`);
      return;
    }
    const parsed = createPaymentSchema.safeParse({
      customerId,
      amountCents: shown,
      paidOn,
      method,
      notes,
      orderIds: choosing && selected.length > 0 ? selected : undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira os campos');
      return;
    }
    setError(undefined);
    create.mutate(parsed.data, {
      onSuccess: () => {
        toast.success('Pagamento registrado');
        onClose();
      },
    });
  }

  if (statement.isPending) return <Skeleton className="h-64" />;
  if (statement.error) return <p className="text-destructive text-sm">{statement.error.message}</p>;
  if (open.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Este cliente não tem saldo em aberto para receber pagamentos.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Valor pago" required htmlFor="pay-amount" className="sm:col-span-2">
          <div className="flex gap-2">
            <MoneyInput
              id="pay-amount"
              value={shown}
              onChange={(v) => {
                setAmount(v);
                setError(undefined);
              }}
            />
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => setAmount(max)}
            >
              Quitar tudo
            </Button>
          </div>
          <p className="text-muted-foreground text-xs">
            Em aberto{choosing && selected.length > 0 ? ' nos pedidos escolhidos' : ''}:{' '}
            <span className="font-medium tabular-nums">{brl(max)}</span>
          </p>
        </Field>
        <Field label="Data do pagamento" required htmlFor="pay-date">
          <Input
            id="pay-date"
            type="date"
            max={todayISO()}
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
          />
        </Field>
        <Field label="Forma de pagamento" required htmlFor="pay-method">
          <Select
            id="pay-method"
            value={method}
            onChange={(e) => setMethod(e.target.value as ReceivedMethod)}
          >
            {Object.entries(RECEIVED_METHOD_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Observação" htmlFor="pay-notes" className="sm:col-span-2">
          <Textarea
            id="pay-notes"
            rows={2}
            placeholder="Opcional: comprovante, quem pagou…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            className="accent-primary size-4"
            checked={choosing}
            onChange={(e) => {
              setChoosing(e.target.checked);
              setError(undefined);
            }}
          />
          Escolher quais pedidos quitar
        </label>
        {choosing && (
          <ul className="max-h-44 divide-y overflow-y-auto rounded-lg border">
            {open.map((o) => (
              <li key={o.id}>
                <label className="hover:bg-muted/50 flex cursor-pointer items-center gap-2.5 px-3 py-2">
                  <input
                    type="checkbox"
                    className="accent-primary size-4"
                    checked={selected.includes(o.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, o.id]
                          : selected.filter((id) => id !== o.id),
                      )
                    }
                  />
                  <span className="flex-1">{openOrderLabel(o)}</span>
                  <span className="font-medium tabular-nums">{brl(o.remainingCents)}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      {shown > 0 && preview.length > 0 && (
        <div className="bg-muted/50 rounded-lg p-3 text-sm">
          <p className="text-muted-foreground mb-1.5 text-xs font-medium">
            {choosing && selected.length > 0
              ? 'Como o valor será distribuído'
              : 'Como o valor será distribuído (do mais antigo ao mais novo)'}
          </p>
          <ul className="flex flex-col gap-1">
            {preview.slice(0, 4).map(({ order, applied }) => (
              <li key={order.id} className="flex justify-between gap-3">
                <span className="truncate">{openOrderLabel(order)}</span>
                <span className="shrink-0 tabular-nums">
                  {applied >= order.remainingCents
                    ? `quita ${brl(applied)}`
                    : `abate ${brl(applied)} (restam ${brl(order.remainingCents - applied)})`}
                </span>
              </li>
            ))}
          </ul>
          {preview.length > 4 && (
            <p className="text-muted-foreground mt-1 text-xs">
              e mais {preview.length - 4} pedido(s), em ordem de data
            </p>
          )}
        </div>
      )}

      <FieldError message={error ?? create.error?.message} />
      <RequiredLegend />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={create.isPending || shown <= 0}>
          {create.isPending ? 'Registrando…' : 'Registrar pagamento'}
        </Button>
      </div>
    </form>
  );
}

/**
 * Receives a payment from a customer. Without choosing orders it settles the oldest
 * ones first; the amount can never exceed the open balance.
 */
export function PaymentDialog({
  open,
  onClose,
  customerId,
  customerName,
  preselectedOrderIds = [],
}: {
  open: boolean;
  onClose: () => void;
  customerId: string;
  customerName?: string;
  preselectedOrderIds?: string[];
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <div className="flex flex-col gap-1 pr-6">
          <DialogTitle>Registrar pagamento</DialogTitle>
          <DialogDescription>
            {customerName ? `${customerName} · ` : ''}
            {dateBR(todayISO())}
          </DialogDescription>
        </div>
        {open && (
          <PaymentForm
            customerId={customerId}
            preselectedOrderIds={preselectedOrderIds}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
