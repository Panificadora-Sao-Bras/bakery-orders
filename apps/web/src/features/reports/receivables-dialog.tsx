import { useState } from 'react';
import { Banknote, ChevronDown, ClipboardCopy, MessageCircle, Users } from 'lucide-react';
import { toast } from 'sonner';
import type { Receivables } from '@orders/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { Pagination } from '@/components/shared/pagination';
import { matchesSearch } from '@orders/shared';
import { usePaged } from '@/lib/use-paged';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { openOrderLabel } from '@/features/payments/order-label';
import { dateBR, plural } from '@/lib/format';
import { useHideValues } from './privacy';
import { PAYMENT_METHOD_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { debtMessage, whatsappNumber, whatsappUrl } from '@/lib/whatsapp';
import { useReceivables } from './queries';

export type ReceivablesMode = 'receivable';

function CustomerRow({ customer }: { customer: Receivables['customers'][number] }) {
  const [open, setOpen] = useState(false);
  const { money: brl } = useHideValues();
  const [paying, setPaying] = useState(false);
  const number = whatsappNumber(customer.phone);
  const message = debtMessage(customer);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      toast.success('Mensagem copiada');
    } catch {
      toast.error('Não foi possível copiar a mensagem');
    }
  }

  return (
    <li className="border-b last:border-0">
      <div className="flex flex-wrap items-center gap-3 px-5 py-3">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <ChevronDown
            className={cn(
              'text-muted-foreground size-4 shrink-0 transition-transform',
              !open && '-rotate-90',
            )}
          />
          <span className="min-w-0">
            <span className="block truncate font-medium">{customer.name}</span>
            <span className="text-muted-foreground block text-xs">
              {customer.phone ?? 'sem telefone'} ·{' '}
              {plural(customer.orders.length, 'pedido', 'pedidos')}
            </span>
          </span>
        </button>
        <div className="text-right">
          <p className="font-semibold tabular-nums">{brl(customer.receivableCents)}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setPaying(true)}>
            <Banknote /> Registrar pagamento
          </Button>
          <Button
            size="sm"
            disabled={!number}
            title={
              number
                ? 'Abre o WhatsApp com a mensagem pronta'
                : customer.phone
                  ? 'Telefone inválido: corrija no cadastro do cliente'
                  : 'Cliente sem telefone cadastrado'
            }
            onClick={() =>
              number && window.open(whatsappUrl(number, message), '_blank', 'noopener')
            }
          >
            <MessageCircle /> WhatsApp
          </Button>
        </div>
      </div>
      {open && (
        <ul className="bg-muted/40 mx-5 mb-3 divide-y rounded-lg border text-sm">
          {customer.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
              <span className="tabular-nums">
                {o.type === 'OPENING_BALANCE' ? openOrderLabel(o) : dateBR(o.deliveryDate)}
              </span>
              {o.type === 'REGULAR' && (
                <span className="text-muted-foreground">
                  {PAYMENT_METHOD_LABEL[o.paymentMethod]}
                </span>
              )}
              {o.paidCents > 0 && (
                <span className="text-muted-foreground text-xs">
                  pago {brl(o.paidCents)} de {brl(o.totalCents)}
                </span>
              )}
              <span className="ml-auto font-medium tabular-nums">{brl(o.remainingCents)}</span>
            </li>
          ))}
          <li className="px-3 py-2">
            <Button variant="link" size="sm" className="h-auto p-0" onClick={copy}>
              <ClipboardCopy /> Copiar mensagem
            </Button>
          </li>
        </ul>
      )}
      <PaymentDialog
        open={paying}
        onClose={() => setPaying(false)}
        customerId={customer.customerId}
        customerName={customer.name}
      />
    </li>
  );
}

/**
 * Customers with open balance TODAY (not period-based; only the customers filter applies).
 * Lets the admin register a payment or message each customer on WhatsApp.
 */
export function ReceivablesDialog({
  mode,
  customerIds,
  onClose,
}: {
  mode: ReceivablesMode | null;
  customerIds: string[];
  onClose: () => void;
}) {
  const { money: brl } = useHideValues();
  const { data, isPending, error } = useReceivables(customerIds, mode !== null);
  const [search, setSearch] = useState('');
  const found = data?.customers.filter((c) => matchesSearch(search, [c.name, c.phone]));
  const debtors = usePaged(found, 8, `${customerIds.join(',')}|${search}`);

  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col gap-0 p-0">
        <div className="border-b px-5 py-4 pr-12">
          <DialogTitle>Clientes em débito</DialogTitle>
          <DialogDescription className="mt-1">
            Saldo em aberto hoje
            {data &&
              ` · ${plural(data.totals.customerCount, 'cliente', 'clientes')} · ${brl(data.totals.receivableCents)}`}
          </DialogDescription>
        </div>
        {data && data.customers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
            <SearchInput
              placeholder="Buscar por nome ou telefone"
              value={search}
              onChange={setSearch}
            />
            <ClearFilters active={!!search} onClear={() => setSearch('')} />
          </div>
        )}
        <div className="overflow-y-auto">
          {isPending && (
            <div className="flex flex-col gap-2 p-5">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          )}
          {error && <p className="text-destructive p-5 text-sm">{error.message}</p>}
          {data && data.customers.length === 0 && (
            <EmptyState
              icon={Users}
              title="Nenhum cliente em débito"
              description="Não há saldo em aberto para os clientes selecionados."
            />
          )}
          {data && data.customers.length > 0 && found?.length === 0 && (
            <p className="text-muted-foreground p-5 text-sm">Nenhum cliente encontrado.</p>
          )}
          {data && data.customers.length > 0 && (
            <ul>
              {debtors.items.map((c) => (
                <CustomerRow key={c.customerId} customer={c} />
              ))}
            </ul>
          )}
        </div>
        {data && (found?.length ?? 0) > 0 && <Pagination {...debtors.pagination} />}
      </DialogContent>
    </Dialog>
  );
}
