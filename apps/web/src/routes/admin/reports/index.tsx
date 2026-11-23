import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { PeriodFilterBar, initialFilter } from '@/features/reports/period-filter';
import { reportParams, useDashboard } from '@/features/reports/queries';
import { FinancialSummary } from '@/features/reports/financial-summary';
import { downloadFile } from '@/lib/api';
import { brl, dateBR } from '@/lib/format';

export const Route = createFileRoute('/admin/reports/')({ component: ReportsPage });

function ReportsPage() {
  const [filter, setFilter] = useState(initialFilter);
  const [downloading, setDownloading] = useState(false);
  const { data } = useDashboard(filter);

  async function exportReport() {
    setDownloading(true);
    try {
      await downloadFile(`/reports/export${reportParams(filter)}`, 'orders.xlsx');
      toast.success('Planilha gerada');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar a planilha');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Escolha o período e os clientes e exporte para planilha."
      />
      <div className="flex flex-col gap-6">
        <PeriodFilterBar value={filter} onChange={setFilter} />
        <FinancialSummary input={data} filter={filter} />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="text-primary size-4" /> Exportar planilha (.xlsx)
            </CardTitle>
            <CardDescription>
              De {dateBR(filter.from)} a {dateBR(filter.to)} ·{' '}
              {filter.customerIds.length === 0
                ? 'todos os clientes'
                : `${filter.customerIds.length} cliente(s) selecionado(s)`}
              . O arquivo traz as abas Pedidos, Itens e Resumo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={exportReport} disabled={downloading}>
              <Download /> {downloading ? 'Gerando…' : 'Baixar planilha'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Por cliente</CardTitle>
            <CardDescription>Maiores valores faturados no período.</CardDescription>
          </CardHeader>
          <div className="pt-3">
            {data?.topCustomers.length === 0 ? (
              <p className="text-muted-foreground px-5 pb-5 text-sm">Sem pedidos no período.</p>
            ) : (
              <Table>
                <Thead>
                  <tr>
                    <Th>Cliente</Th>
                    <Th className="text-right">Faturado</Th>
                    <Th className="text-right">A receber hoje</Th>
                  </tr>
                </Thead>
                <tbody>
                  {data?.topCustomers.map((c) => (
                    <Tr key={c.customerId}>
                      <Td className="font-medium">{c.name}</Td>
                      <Td className="text-right tabular-nums">{brl(c.invoicedCents)}</Td>
                      <Td className="text-right tabular-nums">{brl(c.receivableCents)}</Td>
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
