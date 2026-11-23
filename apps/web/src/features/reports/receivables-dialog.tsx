import { useState } from 'react';
import { ChevronDown, ClipboardCopy, MessageCircle, Users } from 'lucide-react';
import { toast } from 'sonner';
import type { Receivables } from '@orders/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { brl, dateBR, plural } from '@/lib/format';
import { PAYMENT_METHOD_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { debtMessage, whatsappNumber, whatsappUrl } from '@/lib/whatsapp';
import { useReceivables, type PeriodFilter } from './queries';

export type ReceivablesMode = 'receivable' | 'overdue';

function CustomerRow({ customer }: { customer: Receivables['customers'][number] }) {
  const [open, setOpen] = useState(false);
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
              {plural(customer.orders.length, 'pedido', 'pedidos')} ·{' '}
              {customer.phone ?? 'sem telefone'}
            </span>
          </span>
        </button>
        <div className="text-right">
          <p className="font-semibold tabular-nums">{brl(customer.receivableCents)}</p>
          {customer.overdueCents > 0 && (
            <p className="text-destructive text-xs tabular-nums">
              {brl(customer.overdueCents)} vencido
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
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
          <Button size="icon" variant="outline" onClick={copy} title="Copiar mensagem">
            <ClipboardCopy />
            <span className="sr-only">Copiar mensagem</span>
          </Button>
        </div>
      </div>
      {open && (
        <ul className="bg-muted/40 mx-5 mb-3 divide-y rounded-lg border text-sm">
          {customer.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
              <span className="tabular-nums">{dateBR(o.deliveryDate)}</span>
              <span className="text-muted-foreground">{PAYMENT_METHOD_LABEL[o.paymentMethod]}</span>
              {o.dueDate && (
                <Badge variant={o.overdue ? 'danger' : 'info'}>
                  {o.overdue ? 'Venceu' : 'Vence'} em {dateBR(o.dueDate)}
                </Badge>
              )}
              <span className="ml-auto font-medium tabular-nums">{brl(o.totalCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** Customers with open balance for the dashboard period; lets the admin message each one on WhatsApp. */
export function ReceivablesDialog({
  mode,
  filter,
  onClose,
}: {
  mode: ReceivablesMode | null;
  filter: PeriodFilter;
  onClose: () => void;
}) {
  const overdueOnly = mode === 'overdue';
  const { data, isPending, error } = useReceivables(filter, overdueOnly, mode !== null);

  return (
    <Dialog open={mode !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col gap-0 p-0">
        <div className="border-b px-5 py-4 pr-12">
          <DialogTitle>
            {overdueOnly ? 'Clientes com débitos vencidos' : 'Clientes com valores a receber'}
          </DialogTitle>
          <DialogDescription className="mt-1">
            Pedidos de {dateBR(filter.from)} a {dateBR(filter.to)}
            {data &&
              ` · ${brl(data.totals.receivableCents)} em ${plural(data.totals.customerCount, 'cliente', 'clientes')}`}
            . O WhatsApp abre com a mensagem pronta; você só confere e envia.
          </DialogDescription>
        </div>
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
              title={overdueOnly ? 'Nenhum débito vencido' : 'Nenhum valor a receber'}
              description="Não há pedidos em aberto neste período."
            />
          )}
          {data && data.customers.length > 0 && (
            <ul>
              {data.customers.map((c) => (
                <CustomerRow key={c.customerId} customer={c} />
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
