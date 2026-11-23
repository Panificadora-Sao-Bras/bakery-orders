import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { FiltroPeriodoBar, filtroInicial } from '@/features/relatorios/filtro-periodo';
import { paramsRelatorio, useDashboard } from '@/features/relatorios/queries';
import { ResumoFinanceiro } from '@/features/relatorios/resumo-financeiro';
import { baixar } from '@/lib/api';
import { brl, dataBR } from '@/lib/format';

export const Route = createFileRoute('/admin/relatorios/')({ component: Relatorios });

function Relatorios() {
  const [filtro, setFiltro] = useState(filtroInicial);
  const [baixando, setBaixando] = useState(false);
  const { data } = useDashboard(filtro);

  async function exportar() {
    setBaixando(true);
    try {
      await baixar(`/relatorios/exportacao${paramsRelatorio(filtro)}`, 'pedidos.xlsx');
      toast.success('Planilha gerada');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar a planilha');
    } finally {
      setBaixando(false);
    }
  }

  return (
    <>
      <PageHeader
        titulo="Relatórios"
        descricao="Escolha o período e os clientes e exporte para planilha."
      />
      <div className="flex flex-col gap-6">
        <FiltroPeriodoBar value={filtro} onChange={setFiltro} />
        <ResumoFinanceiro dados={data} />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="text-primary size-4" /> Exportar planilha (.xlsx)
            </CardTitle>
            <CardDescription>
              De {dataBR(filtro.de)} a {dataBR(filtro.ate)} ·{' '}
              {filtro.clienteIds.length === 0
                ? 'todos os clientes'
                : `${filtro.clienteIds.length} cliente(s) selecionado(s)`}
              . O arquivo traz as abas Pedidos, Itens e Resumo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={exportar} disabled={baixando}>
              <Download /> {baixando ? 'Gerando…' : 'Baixar planilha'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Por cliente</CardTitle>
            <CardDescription>Maiores valores faturados no período.</CardDescription>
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
