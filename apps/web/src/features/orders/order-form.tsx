import { useMemo, useRef, useState } from 'react';
import { Minus, Plus, ShoppingBasket } from 'lucide-react';
import { toast } from 'sonner';
import {
  LIMITS,
  createOrderSchema,
  lineCents,
  type Customer,
  type PaymentMethod,
  type Order,
} from '@orders/shared';
import { DatePicker } from '@/components/ui/date-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Field,
  FieldError,
  Input,
  Textarea,
  RequiredLegend,
  CharCount,
} from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { CustomerSelect } from '@/features/customers/customer-select';
import { useProducts } from '@/features/products/queries';
import { brl, qty, todayISO } from '@/lib/format';
import { PAYMENT_METHOD_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { uuid } from '@/lib/uuid';
import { useCreateOrder } from './queries';

const PAYMENT_METHODS: PaymentMethod[] = ['CASH', 'PIX', 'CARD', 'ON_CREDIT'];
// Most sales are on credit and registered after the delivery, so the form starts that way.
const DEFAULT_METHOD: PaymentMethod = 'ON_CREDIT';

/**
 * Order creation. Same form for admin and deliverer: the deliverer registers the
 * order at delivery time, so "delivered" and (for cash/pix/card) "paid" come
 * pre-checked; the admin can adjust them.
 */
export function OrderForm({
  mode,
  initialCustomer,
  onCreated,
  onCancel,
}: {
  mode: 'admin' | 'entregador';
  /** Pre-selected customer (e.g. coming from the customer page). */
  initialCustomer?: Customer | null;
  onCreated: (p: Order) => void;
  /** "Cancelar": leaves the form without saving. */
  onCancel: () => void;
}) {
  const inField = mode === 'entregador';
  const [customer, setCustomer] = useState<Customer | null>(initialCustomer ?? null);
  const [deliveryDate, setDeliveryDate] = useState(todayISO);
  const [method, setMethod] = useState<PaymentMethod>(DEFAULT_METHOD);
  const [delivered, setDelivered] = useState(true);
  const [paid, setPaid] = useState(false); // the default method is on credit
  const [notes, setNotes] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const orderIdRef = useRef(uuid()); // evita duplicar em duplo clique/reenvio
  // "Adicionar mais": after saving, the form starts over instead of leaving the page.
  const [addMore, setAddMore] = useState(false);

  const products = useProducts();
  const create = useCreateOrder();
  const onCredit = method === 'ON_CREDIT';

  const lines = useMemo(
    () => (products.data ?? []).filter((p) => (quantities[p.id] ?? 0) > 0),
    [products.data, quantities],
  );
  // Display only: the official total is computed on the server.
  const total = lines.reduce(
    (s, p) => s + lineCents(quantities[p.id] ?? 0, p.currentPriceCents),
    0,
  );
  const unitCount = lines.reduce((s, p) => s + (quantities[p.id] ?? 0), 0);

  // What the user is typing ("1," is not a number yet); cleared when the field loses focus.
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  // Half bags exist: quantities move in steps of 0.5.
  const setQuantity = (id: string, q: number) => {
    setErrors({});
    setQuantities((s) => ({ ...s, [id]: Math.max(0, Math.min(99999, Math.round(q * 2) / 2)) }));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = createOrderSchema.safeParse({
      id: orderIdRef.current,
      customerId: customer?.id ?? '',
      deliveryDate,
      paymentMethod: method,
      notes,
      delivered,
      paid: !onCredit && paid,
      items: lines.map((p) => ({ productId: p.id, quantity: quantities[p.id] })),
    });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      for (const i of parsed.error.issues) m[String(i.path[0])] ??= i.message;
      if (m.customerId) m.customerId = 'Selecione o cliente';
      setErrors(m);
      toast.error('Confira os campos destacados');
      return;
    }
    setErrors({});
    create.mutate(parsed.data, {
      onSuccess: (p) => {
        toast.success('Pedido registrado');
        if (!addMore) {
          onCreated(p);
          return;
        }
        // Batch entry: cliente, forma de pagamento e entregue/pago ficam como estavam
        // (o mesmo cliente costuma repetir vários pedidos seguidos); só o pedido em si
        // (itens, data, notas) volta ao ponto de partida.
        orderIdRef.current = uuid();
        setDeliveryDate(todayISO());
        setNotes('');
        setQuantities({});
        setDrafts({});
        setErrors({});
        create.reset();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    });
  }

  return (
    <form onSubmit={submit} className={'flex flex-col gap-4'}>
      <RequiredLegend />
      <Card>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Cliente"
            required
            htmlFor="customer"
            error={errors.customerId}
            className="sm:col-span-2"
          >
            <CustomerSelect
              id="customer"
              value={customer}
              onChange={setCustomer}
              invalid={!!errors.customerId}
            />
          </Field>
          <Field
            label="Data da entrega"
            required
            htmlFor="delivery-date"
            error={errors.deliveryDate}
          >
            <DatePicker
              id="delivery-date"
              value={deliveryDate}
              onChange={(v) => {
                setDeliveryDate(v);
                setErrors({});
              }}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Produtos
            <span aria-hidden className="text-destructive ml-0.5">
              *
            </span>
            <span className="sr-only"> (obrigatório: ao menos um item)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 pt-3">
          {products.isPending && <Skeleton className="h-32" />}
          {products.data?.map((p) => {
            const q = quantities[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className={cn(
                  'flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border px-3 py-2.5',
                  q > 0 ? 'border-primary/40 bg-primary-soft/50' : 'border-transparent',
                )}
              >
                <div className="w-full min-w-0 flex-1 sm:w-auto">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="text-muted-foreground text-xs">
                    {brl(p.currentPriceCents)} / {p.unit}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={q === 0}
                    onClick={() => setQuantity(p.id, q - 1)}
                  >
                    <Minus />
                    <span className="sr-only">Diminuir {p.name}</span>
                  </Button>
                  <Input
                    aria-label={`Quantidade de ${p.name}`}
                    inputMode="decimal"
                    maxLength={7}
                    className="h-9 w-16 px-1 text-center tabular-nums"
                    value={drafts[p.id] ?? qty(q)}
                    onChange={(e) => {
                      const text = e.target.value.replace(/[^\d,.]/g, '');
                      setDrafts((d) => ({ ...d, [p.id]: text }));
                      setQuantity(p.id, Number(text.replace(',', '.')) || 0);
                    }}
                    onBlur={() => setDrafts(({ [p.id]: _drop, ...rest }) => rest)}
                    onFocus={(e) => e.target.select()}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(p.id, q + 1)}
                  >
                    <Plus />
                    <span className="sr-only">Aumentar {p.name}</span>
                  </Button>
                  <Button
                    type="button"
                    variant={q % 1 === 0.5 ? 'default' : 'outline'}
                    size="icon"
                    aria-pressed={q % 1 === 0.5}
                    onClick={() => setQuantity(p.id, q % 1 === 0.5 ? q - 0.5 : q + 0.5)}
                  >
                    <span aria-hidden>½</span>
                    <span className="sr-only">Meia bolsa de {p.name}</span>
                  </Button>
                </div>
                <p className="w-20 text-right text-sm font-medium tabular-nums">
                  {q > 0 ? brl(lineCents(q, p.currentPriceCents)) : ''}
                </p>
              </div>
            );
          })}
          <FieldError message={errors.items} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pagamento</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="radiogroup"
            aria-label="Forma de pagamento"
          >
            {PAYMENT_METHODS.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={method === f}
                onClick={() => {
                  setMethod(f);
                  setErrors({});
                  if (f === 'ON_CREDIT') setPaid(false);
                  else if (inField) setPaid(true);
                }}
                className={cn(
                  'h-10 rounded-lg border text-sm font-medium transition-colors',
                  method === f
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card hover:bg-accent',
                )}
              >
                {PAYMENT_METHOD_LABEL[f]}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={delivered}
                onChange={(e) => setDelivered(e.target.checked)}
              />
              Entrega já realizada
            </label>
            {!onCredit && (
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  className="accent-primary size-4"
                  checked={paid}
                  onChange={(e) => setPaid(e.target.checked)}
                />
                Pagamento já recebido
              </label>
            )}
          </div>

          <Field label="Observações" htmlFor="notes" error={errors.notes}>
            <Textarea
              id="notes"
              rows={2}
              maxLength={LIMITS.orderNotes}
              placeholder="Opcional: recado para a entrega ou para o financeiro"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <CharCount value={notes} max={LIMITS.orderNotes} />
          </Field>
        </CardContent>
      </Card>

      <FieldError message={create.error?.message} />

      <div
        className={cn(
          'bg-card border-primary flex flex-col gap-4 rounded-xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between',
          inField && 'sticky bottom-24 z-10',
        )}
      >
        <div>
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <ShoppingBasket className="size-3.5" /> {qty(unitCount)}{' '}
            {unitCount <= 1 ? 'item' : 'itens'}
          </p>
          <p className="text-xl font-semibold tabular-nums">{brl(total)}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="accent-primary size-4"
              checked={addMore}
              onChange={(e) => setAddMore(e.target.checked)}
            />
            Adicionar mais
          </label>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="lg" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" size="lg" disabled={create.isPending}>
              {create.isPending ? 'Registrando…' : 'Registrar pedido'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
