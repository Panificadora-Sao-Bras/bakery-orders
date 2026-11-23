import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Ban, CheckCircle2, Truck, Undo2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import type { Order } from '@orders/shared';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { DeliveryBadge, PaymentMethodBadge, PaymentBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { brl, dateBR, dateTimeBR } from '@/lib/format';
import { useUpdateDelivery, useUpdatePayment } from './queries';

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

/** Marking delivery/payment: admin only (role rules). */
export function OrderActions({ order }: { order: Order }) {
  const delivery = useUpdateDelivery(order.id);
  const payment = useUpdatePayment(order.id);
  const [canceling, setCanceling] = useState(false);
  const isCanceled = order.deliveryStatus === 'CANCELED';

  const ok = (msg: string) => ({ onSuccess: () => toast.success(msg) });
  const error = delivery.error?.message ?? payment.error?.message;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {order.deliveryStatus === 'PENDING' && (
          <Button
            disabled={delivery.isPending}
            onClick={() =>
              delivery.mutate({ deliveryStatus: 'DELIVERED' }, ok('Entrega registrada'))
            }
          >
            <Truck /> Marcar como entregue
          </Button>
        )}
        {!isCanceled && order.paymentStatus === 'PENDING' && (
          <Button
            variant="secondary"
            disabled={payment.isPending}
            onClick={() => payment.mutate({ paymentStatus: 'PAID' }, ok('Pagamento registrado'))}
          >
            <Wallet /> Marcar como pago
          </Button>
        )}
        {!isCanceled && order.paymentStatus === 'PAID' && (
          <Button
            variant="outline"
            disabled={payment.isPending}
            onClick={() => payment.mutate({ paymentStatus: 'PENDING' }, ok('Pagamento desfeito'))}
          >
            <Undo2 /> Desfazer pagamento
          </Button>
        )}
        {!isCanceled && (
          <Button variant="outline" className="text-destructive" onClick={() => setCanceling(true)}>
            <Ban /> Cancelar pedido
          </Button>
        )}
      </div>
      {error && <p className="text-destructive mt-2 text-sm">{error}</p>}
      <ConfirmDialog
        open={canceling}
        onClose={() => setCanceling(false)}
        title="Cancelar este pedido?"
        description="O pedido sai dos totais faturados. Essa ação não pode ser desfeita."
        confirmLabel="Cancelar pedido"
        destructive
        pending={delivery.isPending}
        onConfirm={() =>
          delivery.mutate(
            { deliveryStatus: 'CANCELED' },
            {
              onSuccess: () => {
                toast.success('Pedido cancelado');
                setCanceling(false);
              },
            },
          )
        }
      />
    </>
  );
}

export function OrderDetails({ order, admin }: { order: Order; admin?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <DeliveryBadge status={order.deliveryStatus} />
            <PaymentBadge status={order.paymentStatus} />
            <PaymentMethodBadge method={order.paymentMethod} />
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Info label="Cliente">
              {admin ? (
                <Link
                  to="/admin/customers/$id"
                  params={{ id: order.customer.id }}
                  className="text-primary hover:underline"
                >
                  {order.customer.name}
                </Link>
              ) : (
                order.customer.name
              )}
            </Info>
            <Info label="Data da entrega">{dateBR(order.deliveryDate)}</Info>
            <Info label="Registrado por">{order.createdBy.name}</Info>
            <Info label="Registrado em">{dateTimeBR(order.createdAt)}</Info>
            {order.dueDate && <Info label="Vencimento">{dateBR(order.dueDate)}</Info>}
            {order.paidAt && <Info label="Pago em">{dateTimeBR(order.paidAt)}</Info>}
          </dl>
          {order.notes && (
            <div className="bg-muted/60 rounded-lg p-3 text-sm">
              <p className="text-muted-foreground mb-0.5 text-xs">Observações</p>
              {order.notes}
            </div>
          )}
          {admin && <OrderActions order={order} />}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Itens</CardTitle>
        </CardHeader>
        <div className="pt-3">
          <Table>
            <Thead>
              <tr>
                <Th>Produto</Th>
                <Th className="text-right">Qtd.</Th>
                <Th className="hidden text-right sm:table-cell">Preço un.</Th>
                <Th className="text-right">Subtotal</Th>
              </tr>
            </Thead>
            <tbody>
              {order.items.map((i) => (
                <Tr key={i.id}>
                  <Td className="font-medium">{i.productName}</Td>
                  <Td className="text-right tabular-nums">
                    {i.quantity} {i.unit}
                  </Td>
                  <Td className="text-muted-foreground hidden text-right tabular-nums sm:table-cell">
                    {brl(i.unitPriceCents)}
                  </Td>
                  <Td className="text-right font-medium tabular-nums">{brl(i.subtotalCents)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <div className="flex items-center justify-between border-t px-4 py-3">
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="size-4" /> Total do pedido
            </span>
            <span className="text-xl font-semibold tabular-nums">{brl(order.totalCents)}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
