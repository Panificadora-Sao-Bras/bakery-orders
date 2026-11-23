import { Link, createFileRoute, useNavigate } from '@tanstack/react-router';
import { ClipboardList, Plus } from 'lucide-react';
import { z } from 'zod';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { EntregaBadge, FormaBadge, PagamentoBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { FiltrosPedidosBar } from '@/features/pedidos/filtros-pedidos';
import { usePedidos, type FiltrosLista } from '@/features/pedidos/queries';
import { brl, dataBR } from '@/lib/format';

const buscaSchema = z.object({
  clienteId: z.string().optional(),
  statusEntrega: z.enum(['PENDENTE', 'ENTREGUE', 'CANCELADO']).optional(),
  statusPagamento: z.enum(['PENDENTE', 'PAGO']).optional(),
  formaPagamento: z.enum(['DINHEIRO', 'PIX', 'CARTAO', 'A_PRAZO']).optional(),
  de: z.string().optional(),
  ate: z.string().optional(),
  page: z.number().optional(),
});

export const Route = createFileRoute('/admin/pedidos/')({
  validateSearch: buscaSchema,
  component: PedidosPage,
});

function PedidosPage() {
  const busca = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const filtros: FiltrosLista = { ...busca, page: busca.page ?? 1, pageSize: 15 };
  const { data, isPending, error } = usePedidos(filtros);

  return (
    <>
      <PageHeader
        titulo="Pedidos"
        descricao="Acompanhe entregas e pagamentos."
        acoes={
          <Button asChild>
            <Link to="/admin/pedidos/novo">
              <Plus /> Novo pedido
            </Link>
          </Button>
        }
      />
      <Card>
        <FiltrosPedidosBar
          filtros={filtros}
          onChange={(f) => void navigate({ search: { ...f, pageSize: undefined } as never })}
        />
        {isPending && (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.itens.length === 0 && (
          <EmptyState
            icone={ClipboardList}
            titulo="Nenhum pedido encontrado"
            descricao="Ajuste os filtros ou registre um novo pedido."
          />
        )}
        {data && data.itens.length > 0 && (
          <>
            <Table>
              <Thead>
                <tr>
                  <Th>Entrega</Th>
                  <Th>Cliente</Th>
                  <Th className="hidden lg:table-cell">Forma</Th>
                  <Th>Entrega</Th>
                  <Th>Pagamento</Th>
                  <Th className="text-right">Total</Th>
                  <Th className="w-20" />
                </tr>
              </Thead>
              <tbody>
                {data.itens.map((p) => (
                  <Tr key={p.id} className="hover:bg-muted/40">
                    <Td className="whitespace-nowrap tabular-nums">{dataBR(p.dataEntrega)}</Td>
                    <Td>
                      <p className="font-medium">{p.cliente.nome}</p>
                      <p className="text-muted-foreground text-xs">por {p.criadoPor.nome}</p>
                    </Td>
                    <Td className="hidden lg:table-cell">
                      <FormaBadge forma={p.formaPagamento} />
                    </Td>
                    <Td>
                      <EntregaBadge status={p.statusEntrega} />
                    </Td>
                    <Td>
                      <PagamentoBadge status={p.statusPagamento} />
                    </Td>
                    <Td className="text-right font-medium tabular-nums">{brl(p.totalCentavos)}</Td>
                    <Td className="text-right">
                      <Button asChild variant="ghost" size="sm">
                        <Link to="/admin/pedidos/$id" params={{ id: p.id }}>
                          Abrir
                        </Link>
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPage={(page) => void navigate({ search: (s: object) => ({ ...s, page }) as never })}
            />
          </>
        )}
      </Card>
    </>
  );
}
