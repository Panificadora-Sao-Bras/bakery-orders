import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Banknote, Landmark, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState } from '@/components/shared/empty-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { OpeningBalanceDialog } from '@/features/payments/opening-balance-dialog';
import { openOrderLabel } from '@/features/payments/order-label';
import { PaymentDialog } from '@/features/payments/payment-dialog';
import { useVoidPayment } from '@/features/payments/queries';
import { brl, dateBR } from '@/lib/format';
import { RECEIVED_METHOD_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { useHelp } from '@/lib/use-help';
import { useSort, useSorted } from '@/lib/use-sort';
import { useCustomerStatement } from './queries';

const PAGE_SIZE = 8;

/** "Conta do cliente": open balance, open orders and payment history (admin). */
export function CustomerAccount({
  customerId,
  customerName,
}: {
  customerId: string;
  customerName: string;
}) {
  const { data, isPending, error } = useCustomerStatement(customerId);
  const voidPayment = useVoidPayment();
  const { on: showHelp } = useHelp();
  const [paying, setPaying] = useState(false);
  const [openingBalance, setOpeningBalance] = useState(false);
  const [voidingId, setVoidingId] = useState<string | null>(null);
  const [page, setPage] = useState(1); // payments
  const [ordersPage, setOrdersPage] = useState(1); // open orders

  // Open orders come oldest first (the order payments settle them); payments newest first.
  const orderSort = useSort<'date' | 'total' | 'paid' | 'remaining'>({ key: 'date', dir: 'asc' }, [
    'total',
    'paid',
    'remaining',
  ]);
  const paymentSort = useSort<'date' | 'method' | 'amount'>({ key: 'date', dir: 'desc' }, [
    'date',
    'amount',
  ]);
  const sortedOrders = useSorted(data?.openOrders, orderSort.sort, {
    date: (o) => o.deliveryDate,
    total: (o) => o.totalCents,
    paid: (o) => o.paidCents,
    remaining: (o) => o.remainingCents,
  });
  const sortedPayments = useSorted(data?.payments, paymentSort.sort, {
    date: (p) => p.paidOn,
    method: (p) => RECEIVED_METHOD_LABEL[p.method],
    amount: (p) => p.amountCents,
  });
  const sortOrders = (key: 'date' | 'total' | 'paid' | 'remaining') => {
    orderSort.toggle(key);
    setOrdersPage(1);
  };
  const sortPayments = (key: 'date' | 'method' | 'amount') => {
    paymentSort.toggle(key);
    setPage(1);
  };

  const paymentCount = data?.payments.length ?? 0;
  // Voiding or refetching can shrink the list: never sit on a page that no longer exists.
  const openCount = data?.openOrders.length ?? 0;
  const safeOrdersPage = Math.min(ordersPage, Math.max(1, Math.ceil(openCount / PAGE_SIZE)));
  const safePage = Math.min(page, Math.max(1, Math.ceil(paymentCount / PAGE_SIZE)));

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle className="flex items-center gap-2">
            <Wallet className="text-primary size-4" /> Pagamentos e saldo
          </CardTitle>
          <CardDescription>
            Pedidos em aberto, histórico de pagamentos e lançamentos.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setPaying(true)}>
            <Banknote /> Registrar pagamento
          </Button>
          <Button size="sm" variant="outline" onClick={() => setOpeningBalance(true)}>
            <Landmark /> Lançar saldo anterior
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {isPending && <Skeleton className="h-40" />}
        {error && <p className="text-destructive text-sm">{error.message}</p>}
        {data && (
          <>
            <section>
              <h3 className="mb-2 text-sm font-semibold">
                Pedidos em aberto
                {data.openOrders.length > 0 && (
                  <span className="text-muted-foreground ml-2 font-normal">
                    falta {brl(data.balanceCents)}
                  </span>
                )}
              </h3>
              {showHelp && (
                <p className="text-muted-foreground mb-2 text-xs">
                  O saldo em aberto é o que o cliente ainda não pagou. Cada pagamento registrado
                  quita primeiro o pedido mais antigo, depois o seguinte, e assim por diante.
                </p>
              )}
              {data.openOrders.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nenhum pedido em aberto.</p>
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  <Table>
                    <Thead>
                      <tr>
                        <SortHeader
                          label="Pedido"
                          sortKey="date"
                          sort={orderSort.sort}
                          onSort={sortOrders}
                        />
                        <SortHeader
                          label="Total"
                          sortKey="total"
                          sort={orderSort.sort}
                          onSort={sortOrders}
                          align="right"
                          className="text-right"
                        />
                        <SortHeader
                          label="Pago"
                          sortKey="paid"
                          sort={orderSort.sort}
                          onSort={sortOrders}
                          align="right"
                          className="hidden text-right sm:table-cell"
                        />
                        <SortHeader
                          label="Falta"
                          sortKey="remaining"
                          sort={orderSort.sort}
                          onSort={sortOrders}
                          align="right"
                          className="text-right"
                        />
                      </tr>
                    </Thead>
                    <tbody>
                      {(sortedOrders ?? [])
                        .slice((safeOrdersPage - 1) * PAGE_SIZE, safeOrdersPage * PAGE_SIZE)
                        .map((o) => (
                          <Tr key={o.id}>
                            <Td>
                              <Link
                                to="/admin/orders/$id"
                                params={{ id: o.id }}
                                className="text-primary font-medium hover:underline"
                              >
                                {openOrderLabel(o)}
                              </Link>
                            </Td>
                            <Td className="text-right tabular-nums">{brl(o.totalCents)}</Td>
                            <Td className="text-muted-foreground hidden text-right tabular-nums sm:table-cell">
                              {brl(o.paidCents)}
                            </Td>
                            <Td className="text-right font-medium tabular-nums">
                              {brl(o.remainingCents)}
                            </Td>
                          </Tr>
                        ))}
                    </tbody>
                  </Table>
                  <Pagination
                    page={safeOrdersPage}
                    pageSize={PAGE_SIZE}
                    total={openCount}
                    onPage={setOrdersPage}
                  />
                </div>
              )}
            </section>

            <section>
              <h3 className="mb-2 text-sm font-semibold">Pagamentos</h3>
              {data.payments.length === 0 ? (
                <EmptyState
                  icon={Banknote}
                  title="Nenhum pagamento registrado"
                  description="Os pagamentos deste cliente aparecem aqui."
                />
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  <Table>
                    <Thead>
                      <tr>
                        <SortHeader
                          label="Data"
                          sortKey="date"
                          sort={paymentSort.sort}
                          onSort={sortPayments}
                        />
                        <SortHeader
                          label="Forma"
                          sortKey="method"
                          sort={paymentSort.sort}
                          onSort={sortPayments}
                        />
                        <SortHeader
                          label="Valor"
                          sortKey="amount"
                          sort={paymentSort.sort}
                          onSort={sortPayments}
                          align="right"
                          className="text-right"
                        />
                        <Th className="w-24" />
                      </tr>
                    </Thead>
                    <tbody>
                      {(sortedPayments ?? [])
                        .slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
                        .map((p) => (
                          <Tr key={p.id} className={cn(p.voidedAt && 'text-muted-foreground')}>
                            <Td>
                              <span className="tabular-nums">{dateBR(p.paidOn)}</span>
                              {p.notes && (
                                <p className="text-muted-foreground max-w-48 truncate text-xs">
                                  {p.notes}
                                </p>
                              )}
                            </Td>
                            <Td>{RECEIVED_METHOD_LABEL[p.method]}</Td>
                            <Td className="text-right tabular-nums">
                              <span className={cn(p.voidedAt && 'line-through')}>
                                {brl(p.amountCents)}
                              </span>
                            </Td>
                            <Td className="text-right">
                              {p.voidedAt ? (
                                <Badge variant="neutral">Estornado</Badge>
                              ) : (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive"
                                  onClick={() => setVoidingId(p.id)}
                                >
                                  Estornar
                                </Button>
                              )}
                            </Td>
                          </Tr>
                        ))}
                    </tbody>
                  </Table>
                  <Pagination
                    page={safePage}
                    pageSize={PAGE_SIZE}
                    total={paymentCount}
                    onPage={setPage}
                  />
                </div>
              )}
              {voidPayment.error && (
                <p className="text-destructive mt-2 text-sm">{voidPayment.error.message}</p>
              )}
            </section>
          </>
        )}
      </CardContent>

      <PaymentDialog
        open={paying}
        onClose={() => setPaying(false)}
        customerId={customerId}
        customerName={customerName}
      />
      <OpeningBalanceDialog
        open={openingBalance}
        onClose={() => setOpeningBalance(false)}
        customerId={customerId}
        customerName={customerName}
      />
      <ConfirmDialog
        open={voidingId !== null}
        onClose={() => setVoidingId(null)}
        title="Estornar este pagamento?"
        description="O valor volta a ficar em aberto nos pedidos que ele quitou. O pagamento continua no histórico, marcado como estornado."
        confirmLabel="Estornar pagamento"
        destructive
        pending={voidPayment.isPending}
        onConfirm={() =>
          voidingId &&
          voidPayment.mutate(voidingId, {
            onSuccess: () => {
              toast.success('Pagamento estornado');
              setVoidingId(null);
            },
            onError: () => setVoidingId(null),
          })
        }
      />
    </Card>
  );
}
