import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { Copy, Download, FileSpreadsheet, MessageSquareText } from 'lucide-react';
import { toast } from 'sonner';
import type { Customer, CustomerReportText } from '@orders/shared';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/input';
import { CustomerSelect } from '@/features/customers/customer-select';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { PeriodFilterBar, initialFilter } from '@/features/reports/period-filter';
import { useDashboard } from '@/features/reports/queries';
import { FinancialSummary } from '@/features/reports/financial-summary';
import { api, downloadFile, qs } from '@/lib/api';
import { brl, dateBR } from '@/lib/format';

export const Route = createFileRoute('/admin/reports/')({ component: ReportsPage });

function ReportsPage() {
  const [filter, setFilter] = useState(initialFilter);
  const [downloading, setDownloading] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [text, setText] = useState('');
  const [textLoading, setTextLoading] = useState(false);
  const { data } = useDashboard(filter);

  async function exportReport() {
    if (!customer) return;
    setDownloading(true);
    try {
      await downloadFile(
        `/reports/export${qs({ customerId: customer.id, from: filter.from, to: filter.to })}`,
        'relatorio.xlsx',
      );
      toast.success('Planilha gerada');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar a planilha');
    } finally {
      setDownloading(false);
    }
  }

  async function generateText() {
    if (!customer) return;
    setTextLoading(true);
    try {
      const r = await api<CustomerReportText>(
        `/reports/customer-text${qs({ customerId: customer.id, from: filter.from, to: filter.to })}`,
      );
      setText(r.text);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar o texto');
    } finally {
      setTextLoading(false);
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Texto copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  }

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Painel financeiro do período e relatório individual por cliente."
      />
      <div className="flex flex-col gap-6">
        <PeriodFilterBar value={filter} onChange={setFilter} />
        <FinancialSummary input={data} filter={filter} />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="text-primary size-4" /> Relatório do cliente
            </CardTitle>
            <CardDescription>
              Planilha (.xlsx) com pedidos, pagamentos e balanço de um cliente no período de{' '}
              {dateBR(filter.from)} a {dateBR(filter.to)}.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <Field label="Cliente" required htmlFor="report-customer">
              <CustomerSelect
                id="report-customer"
                value={customer}
                onChange={(c) => {
                  setCustomer(c);
                  setText('');
                }}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button onClick={exportReport} disabled={!customer || downloading}>
                <Download /> {downloading ? 'Gerando…' : 'Baixar planilha'}
              </Button>
              <Button variant="outline" onClick={generateText} disabled={!customer || textLoading}>
                <MessageSquareText /> {textLoading ? 'Gerando…' : 'Gerar texto'}
              </Button>
            </div>
            {text && (
              <div className="flex flex-col gap-2">
                <Textarea
                  aria-label="Texto do relatório"
                  rows={3}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <div>
                  <Button variant="outline" size="sm" onClick={copyText}>
                    <Copy /> Copiar texto
                  </Button>
                </div>
              </div>
            )}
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
