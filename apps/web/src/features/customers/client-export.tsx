import { useMemo, useRef, useState } from 'react';
import { Copy, Download, FileSpreadsheet, ImageIcon, MessageCircle, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { LIMITS, type Customer } from '@orders/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Field, Textarea, CharCount } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { PRESETS, range } from '@/features/reports/period-filter';
import { downloadFile, qs } from '@/lib/api';
import { downloadBlob, nodeToPng, slug } from '@/lib/export-image';
import { dateBR, todayISO } from '@/lib/format';
import { cn } from '@/lib/utils';
import { whatsappNumber, whatsappUrl } from '@/lib/whatsapp';
import { ClientStatementCard } from './client-statement-card';
import { useClientStatement, useCustomerInsights } from './queries';

type PresetId = (typeof PRESETS)[number]['id'] | 'tudo' | 'custom';

/**
 * "Exportação para o cliente": what the customer should see (purchases, payments, what is
 * still owed), as a PNG and a WhatsApp message. No company figures here.
 */
export function ClientExport({
  customer,
  initialPeriod,
}: {
  customer: Customer;
  /** Period carried over from the Painel; otherwise starts on the current month. */
  initialPeriod?: { from: string; to: string };
}) {
  const [preset, setPreset] = useState<PresetId>(initialPeriod ? 'custom' : 'mes');
  const [period, setPeriod] = useState(() => initialPeriod ?? range('mes'));
  const [showOrders, setShowOrders] = useState(false);
  // Edits belong to one generated text: when the period changes, the new text wins.
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const { data: insights } = useCustomerInsights(customer.id);
  const {
    data: statement,
    isFetching,
    error,
  } = useClientStatement(customer.id, period.from, period.to);

  const text = statement ? (draft?.base === statement.text ? draft.text : statement.text) : '';

  // A customer with many products can generate a longer message than the usual limit.
  const messageLimit = Math.max(LIMITS.message, text.length);
  const firstMonth = insights?.monthly[0]?.month;
  const fileName = `extrato-${slug(customer.name)}-${period.from}-${period.to}.png`;
  const number = useMemo(() => whatsappNumber(customer.phone), [customer.phone]);

  function choose(id: PresetId) {
    setPreset(id);
    if (id === 'tudo')
      setPeriod({ from: firstMonth ? `${firstMonth}-01` : period.from, to: todayISO() });
    else if (id !== 'custom') setPeriod(range(id));
  }

  async function withImage<T>(action: (blob: Blob) => Promise<T>, failure: string) {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      await action(await nodeToPng(cardRef.current));
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : failure);
    } finally {
      setBusy(false);
    }
  }

  const download = () =>
    withImage(async (blob) => {
      downloadBlob(blob, fileName);
      toast.success('Imagem baixada');
    }, 'Não foi possível gerar a imagem');

  const copyImage = () =>
    withImage(async (blob) => {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast.success('Imagem copiada: é só colar no WhatsApp');
    }, 'Não foi possível copiar a imagem. Use "Baixar imagem".');

  const share = () =>
    withImage(async (blob) => {
      const file = new File([blob], fileName, { type: 'image/png' });
      await navigator.share({ files: [file], text });
    }, 'Compartilhamento cancelado');

  const [sheetBusy, setSheetBusy] = useState(false);
  async function downloadSheet() {
    setSheetBusy(true);
    try {
      await downloadFile(
        `/reports/export${qs({ customerId: customer.id, from: period.from, to: period.to })}`,
        'relatorio.xlsx',
      );
      toast.success('Planilha gerada');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar a planilha');
    } finally {
      setSheetBusy(false);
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

  const canShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [new File([], 'x.png', { type: 'image/png' })] });

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Exportação para o cliente</CardTitle>
          <CardDescription>
            Resumo do que {customer.name} comprou e pagou, pronto para enviar. Não mostra nada da
            empresa, só o que é do cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="bg-muted flex flex-wrap rounded-lg p-1">
              {[...PRESETS, { id: 'tudo' as const, label: 'Tudo' }].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => choose(p.id)}
                  className={cn(
                    'h-7 rounded-md px-3 text-[13px] font-medium whitespace-nowrap transition-colors',
                    preset === p.id
                      ? 'bg-card shadow-sm'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <Field label="De" className="w-44">
              <DatePicker
                value={period.from}
                onChange={(v) => {
                  setPreset('custom');
                  setPeriod((p) => ({ ...p, from: v }));
                }}
              />
            </Field>
            <Field label="Até" className="w-44">
              <DatePicker
                value={period.to}
                onChange={(v) => {
                  setPreset('custom');
                  setPeriod((p) => ({ ...p, to: v }));
                }}
              />
            </Field>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={showOrders}
                onChange={(e) => setShowOrders(e.target.checked)}
              />
              Incluir a lista de pedidos
            </label>
          </div>
          {period.from > period.to && (
            <p className="text-destructive text-sm">A data inicial não pode ser depois da final.</p>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-destructive text-sm">{error.message}</p>}
      {!statement && !error && <Skeleton className="h-96" />}

      {statement && (
        <div className="grid items-start gap-6 xl:grid-cols-[auto_minmax(0,1fr)]">
          <Card className="overflow-x-auto p-4">
            <div className={cn('mx-auto w-fit transition-opacity', isFetching && 'opacity-50')}>
              <ClientStatementCard
                ref={cardRef}
                statement={statement}
                showOrders={showOrders}
                generatedOn={todayISO()}
              />
            </div>
          </Card>

          <div className="flex min-w-0 flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Imagem</CardTitle>
                <CardDescription>
                  Para o WhatsApp: copie a imagem e cole na conversa, ou baixe e anexe.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={download} disabled={busy}>
                  <Download /> Baixar imagem
                </Button>
                <Button variant="outline" onClick={copyImage} disabled={busy}>
                  <ImageIcon /> Copiar imagem
                </Button>
                {canShare && (
                  <Button variant="outline" onClick={share} disabled={busy}>
                    <Share2 /> Compartilhar
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Planilha</CardTitle>
                <CardDescription>
                  Pedidos, pagamentos e balanço de {dateBR(period.from)} a {dateBR(period.to)} no
                  layout da planilha de controle (.xlsx).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" onClick={downloadSheet} disabled={sheetBusy}>
                  <FileSpreadsheet /> {sheetBusy ? 'Gerando…' : 'Baixar planilha'}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Mensagem</CardTitle>
                <CardDescription>
                  Texto do período de {dateBR(period.from)} a {dateBR(period.to)}. Você pode editar
                  antes de enviar.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <Textarea
                  aria-label="Mensagem para o cliente"
                  rows={10}
                  maxLength={messageLimit}
                  value={text}
                  onChange={(e) =>
                    statement && setDraft({ base: statement.text, text: e.target.value })
                  }
                />
                <CharCount value={text} max={messageLimit} />
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={copyText}>
                    <Copy /> Copiar texto
                  </Button>
                  <Button asChild variant="outline">
                    <a
                      href={
                        number
                          ? whatsappUrl(number, text)
                          : `https://wa.me/?text=${encodeURIComponent(text)}`
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle /> Abrir no WhatsApp
                    </a>
                  </Button>
                </div>
                <p className="text-muted-foreground text-xs">
                  {number
                    ? 'Abre a conversa com o número cadastrado do cliente.'
                    : 'Cliente sem telefone válido cadastrado: você escolhe o contato no WhatsApp.'}{' '}
                  O WhatsApp não anexa imagens por link; cole a imagem depois de abrir a conversa.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
