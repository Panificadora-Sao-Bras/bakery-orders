import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { FiltroPeriodoBar, filtroInicial } from '@/features/relatorios/filtro-periodo';
import { useDashboard } from '@/features/relatorios/queries';
import { ResumoFinanceiro } from '@/features/relatorios/resumo-financeiro';
import { brl, dataBR } from '@/lib/format';
import { FORMA_LABEL } from '@/lib/labels';

export const Route = createFileRoute('/admin/')({ component: Painel });

function Painel() {
  const [filtro, setFiltro] = useState(filtroInicial);
  const { data, isError, error } = useDashboard(filtro);

  const serie = (data?.porDia ?? []).map((d) => ({
    data: d.data.slice(8) + '/' + d.data.slice(5, 7),
    iso: d.data,
    Faturado: d.faturadoCentavos / 100,
    Recebido: d.recebidoCentavos / 100,
  }));
  const maxForma = Math.max(1, ...(data?.porFormaPagamento ?? []).map((f) => f.totalCentavos));

  return (
    <>
      <PageHeader
        titulo="Painel"
        descricao={`Resultado de ${dataBR(filtro.de)} a ${dataBR(filtro.ate)}.`}
        acoes={
          <Button asChild>
            <Link to="/admin/pedidos/novo">
              <Plus /> Novo pedido
            </Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-6">
        <FiltroPeriodoBar value={filtro} onChange={setFiltro} />
        {isError && <p className="text-destructive text-sm">{error.message}</p>}
        <ResumoFinanceiro dados={data} />

        <div className="grid gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Faturado e recebido por dia</CardTitle>
              <CardDescription>Pedidos cancelados ficam de fora.</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={serie} margin={{ left: -8, right: 4, top: 8 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="#dde8e1" />
                  <XAxis
                    dataKey="data"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    minTickGap={16}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    width={56}
                    tickFormatter={(v: number) => `R$ ${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: '#eef4f0' }}
                    formatter={(v) => brl(Math.round(Number(v) * 100))}
                    labelFormatter={(_, p) => dataBR(p?.[0]?.payload?.iso)}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Faturado" fill="#9fcdb8" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="Recebido" fill="#177354" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Por forma de pagamento</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {data?.porFormaPagamento.length === 0 && (
                <p className="text-muted-foreground text-sm">Sem pedidos no período.</p>
              )}
              {data?.porFormaPagamento.map((f) => (
                <div key={f.forma}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium">{FORMA_LABEL[f.forma]}</span>
                    <span className="tabular-nums">{brl(f.totalCentavos)}</span>
                  </div>
                  <div className="bg-muted h-2 overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full rounded-full"
                      style={{ width: `${(f.totalCentavos / maxForma) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Maiores clientes</CardTitle>
            <CardDescription>Por valor faturado no período.</CardDescription>
          </CardHeader>
          <div className="pt-3">
            {data?.topClientes.length === 0 ? (
              <p className="text-muted-foreground px-5 pb-5 text-sm">Sem pedidos no período.</p>
            ) : (
              <Table>
                <Thead>
                  <tr>
                    <Th>Cliente</Th>
                    <Th className="text-right">Faturado</Th>
                    <Th className="text-right">A receber</Th>
                  </tr>
                </Thead>
                <tbody>
                  {data?.topClientes.map((c) => (
                    <Tr key={c.clienteId}>
                      <Td className="font-medium">{c.nome}</Td>
                      <Td className="text-right tabular-nums">{brl(c.faturadoCentavos)}</Td>
                      <Td className="text-right tabular-nums">{brl(c.aReceberCentavos)}</Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
