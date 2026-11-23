import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Ban, CheckCircle2, Truck, Undo2, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import type { Pedido } from '@pedidos/shared';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EntregaBadge, FormaBadge, PagamentoBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { brl, dataBR, dataHoraBR } from '@/lib/format';
import { useAtualizarEntrega, useAtualizarPagamento } from './queries';

function Info({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{rotulo}</dt>
      <dd className="mt-0.5 text-sm font-medium">{children}</dd>
    </div>
  );
}

/** Marcação de entrega/pagamento: só o admin (regra de papéis). */
export function PedidoAcoes({ pedido }: { pedido: Pedido }) {
  const entrega = useAtualizarEntrega(pedido.id);
  const pagamento = useAtualizarPagamento(pedido.id);
  const [cancelando, setCancelando] = useState(false);
  const cancelado = pedido.statusEntrega === 'CANCELADO';

  const ok = (msg: string) => ({ onSuccess: () => toast.success(msg) });
  const erro = entrega.error?.message ?? pagamento.error?.message;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {pedido.statusEntrega === 'PENDENTE' && (
          <Button
            disabled={entrega.isPending}
            onClick={() => entrega.mutate({ statusEntrega: 'ENTREGUE' }, ok('Entrega registrada'))}
          >
            <Truck /> Marcar como entregue
          </Button>
        )}
        {!cancelado && pedido.statusPagamento === 'PENDENTE' && (
          <Button
            variant="secondary"
            disabled={pagamento.isPending}
            onClick={() =>
              pagamento.mutate({ statusPagamento: 'PAGO' }, ok('Pagamento registrado'))
            }
          >
            <Wallet /> Marcar como pago
          </Button>
        )}
        {!cancelado && pedido.statusPagamento === 'PAGO' && (
          <Button
            variant="outline"
            disabled={pagamento.isPending}
            onClick={() =>
              pagamento.mutate({ statusPagamento: 'PENDENTE' }, ok('Pagamento desfeito'))
            }
          >
            <Undo2 /> Desfazer pagamento
          </Button>
        )}
        {!cancelado && (
          <Button
            variant="outline"
            className="text-destructive"
            onClick={() => setCancelando(true)}
          >
            <Ban /> Cancelar pedido
          </Button>
        )}
      </div>
      {erro && <p className="text-destructive mt-2 text-sm">{erro}</p>}
      <ConfirmDialog
        aberto={cancelando}
        onFechar={() => setCancelando(false)}
        titulo="Cancelar este pedido?"
        descricao="O pedido sai dos totais faturados. Essa ação não pode ser desfeita."
        confirmar="Cancelar pedido"
        destrutivo
        pendente={entrega.isPending}
        onConfirmar={() =>
          entrega.mutate(
            { statusEntrega: 'CANCELADO' },
            {
              onSuccess: () => {
                toast.success('Pedido cancelado');
                setCancelando(false);
              },
            },
          )
        }
      />
    </>
  );
}

export function PedidoDetalhe({ pedido, admin }: { pedido: Pedido; admin?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <EntregaBadge status={pedido.statusEntrega} />
            <PagamentoBadge status={pedido.statusPagamento} />
            <FormaBadge forma={pedido.formaPagamento} />
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Info rotulo="Cliente">
              {admin ? (
                <Link
                  to="/admin/clientes/$id"
                  params={{ id: pedido.cliente.id }}
                  className="text-primary hover:underline"
                >
                  {pedido.cliente.nome}
                </Link>
              ) : (
                pedido.cliente.nome
              )}
            </Info>
            <Info rotulo="Data da entrega">{dataBR(pedido.dataEntrega)}</Info>
            <Info rotulo="Registrado por">{pedido.criadoPor.nome}</Info>
            <Info rotulo="Registrado em">{dataHoraBR(pedido.criadoEm)}</Info>
            {pedido.dataVencimento && (
              <Info rotulo="Vencimento">{dataBR(pedido.dataVencimento)}</Info>
            )}
            {pedido.pagoEm && <Info rotulo="Pago em">{dataHoraBR(pedido.pagoEm)}</Info>}
          </dl>
          {pedido.observacoes && (
            <div className="bg-muted/60 rounded-lg p-3 text-sm">
              <p className="text-muted-foreground mb-0.5 text-xs">Observações</p>
              {pedido.observacoes}
            </div>
          )}
          {admin && <PedidoAcoes pedido={pedido} />}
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
              {pedido.itens.map((i) => (
                <Tr key={i.id}>
                  <Td className="font-medium">{i.produtoNome}</Td>
                  <Td className="text-right tabular-nums">
                    {i.quantidade} {i.unidade}
                  </Td>
                  <Td className="text-muted-foreground hidden text-right tabular-nums sm:table-cell">
                    {brl(i.precoUnitarioCentavos)}
                  </Td>
                  <Td className="text-right font-medium tabular-nums">{brl(i.subtotalCentavos)}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <div className="flex items-center justify-between border-t px-4 py-3">
            <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="size-4" /> Total do pedido
            </span>
            <span className="text-xl font-semibold tabular-nums">{brl(pedido.totalCentavos)}</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
