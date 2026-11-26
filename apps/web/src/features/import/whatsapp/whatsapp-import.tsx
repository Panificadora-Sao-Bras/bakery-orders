import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Loader2,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { type Customer, type ImportCommitResult, type ReceivedMethod } from '@orders/shared';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { MoneyInput } from '@/components/shared/money-input';
import { Pagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useCustomerInsights } from '@/features/customers/queries';
import { useProducts } from '@/features/products/queries';
import { brl, dateBR, plural, qty } from '@/lib/format';
import { RECEIVED_METHOD_LABEL } from '@/lib/labels';
import { usePaged } from '@/lib/use-paged';
import { useCommitImport } from '../queries';
import { ZoomableImage } from './image-lightbox';
import { isHalf, review, toCommit, type Entries, type Entry, type Line } from './chat-model';
import { parseChat, readChatFolder, type ChatMedia, type ChatMessage } from './parse-chat';

const MIME: Record<string, string> = {
  opus: 'audio/ogg; codecs=opus',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function MediaView({ media, file }: { media: ChatMedia; file: File | undefined }) {
  const [failed, setFailed] = useState(false);
  // Folder files come without a MIME type; audio like .opus then shows up as "0:00 / 0:00".
  // The URL is created AND revoked inside the effect: with StrictMode (dev) the effect runs,
  // cleans up and runs again, so a URL created outside would already be revoked.
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const type = file.type || MIME[ext] || '';
    const objectUrl = URL.createObjectURL(type ? file.slice(0, file.size, type) : file);
    let alive = true;
    void Promise.resolve().then(() => {
      if (alive) {
        setFailed(false);
        setUrl(objectUrl);
      }
    });
    return () => {
      alive = false;
      URL.revokeObjectURL(objectUrl);
      setUrl(null);
    };
  }, [file]);

  if (!file) {
    return (
      <p className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-xs">
        Mídia não encontrada na pasta: {media.fileName}
      </p>
    );
  }
  if (file.size === 0) {
    return (
      <p className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-xs">
        Arquivo vazio na pasta exportada (o WhatsApp não exportou o conteúdo): {media.fileName}
      </p>
    );
  }
  if (!url) return <div className="h-12" aria-hidden />; // URL being created
  const download = (
    <a href={url} download={media.fileName} className="text-primary text-sm underline">
      Baixar {media.fileName}
    </a>
  );
  if (failed) {
    return (
      <div className="flex flex-col gap-1 rounded-md border border-dashed p-4 text-center text-xs">
        <span className="text-muted-foreground">O navegador não conseguiu abrir esta mídia.</span>
        {download}
      </div>
    );
  }
  if (media.kind === 'image' || media.kind === 'sticker') {
    return <ZoomableImage src={url} alt={media.fileName} onError={() => setFailed(true)} />;
  }
  if (media.kind === 'audio') {
    return (
      <audio
        key={url}
        controls
        preload="metadata"
        src={url}
        className="w-full"
        onError={() => setFailed(true)}
      />
    );
  }
  if (media.kind === 'video') {
    return (
      <video
        key={url}
        controls
        preload="metadata"
        src={url}
        className="max-h-72 w-full"
        onError={() => setFailed(true)}
      />
    );
  }
  return download;
}

type ProductOption = { id: string; name: string; currentPriceCents: number };

/** Decision for the message on screen. `key={message.id}` resets it when moving on. */
function Classifier({
  products,
  entry,
  onSave,
  onClear,
}: {
  products: ProductOption[];
  entry: Entry | undefined;
  onSave: (e: Entry) => void;
  onClear: () => void;
}) {
  const blank = (): Line => ({
    productId: products[0]?.id ?? '',
    quantity: 1,
    unitPriceCents: products[0]?.currentPriceCents ?? 0,
  });
  const [kind, setKind] = useState<'order' | 'payment'>(entry?.kind ?? 'order');
  const [lines, setLines] = useState<Line[]>(
    entry?.kind === 'order' ? entry.lines.map((l) => ({ ...l })) : [blank()],
  );
  const [amount, setAmount] = useState(entry?.kind === 'payment' ? entry.amountCents : 0);

  const patch = (i: number, p: Partial<Line>) =>
    setLines((prev) => prev.map((l, k) => (k === i ? { ...l, ...p } : l)));

  const valid =
    kind === 'order'
      ? lines.length > 0 &&
        lines.every((l) => l.productId && isHalf(l.quantity) && l.unitPriceCents > 0)
      : amount > 0;

  return (
    <div className="bg-muted/40 flex flex-col gap-3 rounded-md border p-3">
      <div className="flex gap-2">
        {(['order', 'payment'] as const).map((k) => (
          <Button
            key={k}
            type="button"
            size="sm"
            variant={kind === k ? 'default' : 'outline'}
            className="flex-1"
            onClick={() => setKind(k)}
          >
            {k === 'order' ? 'Pedido' : 'Pagamento'}
          </Button>
        ))}
      </div>
      {kind === 'order' ? (
        <>
          {lines.map((l, i) => (
            <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_6rem_9rem_auto]">
              <Field label="Produto">
                <Select
                  value={l.productId}
                  onChange={(e) =>
                    patch(i, {
                      productId: e.target.value,
                      // New product: back to its current price (still editable).
                      unitPriceCents:
                        products.find((p) => p.id === e.target.value)?.currentPriceCents ?? 0,
                    })
                  }
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Qtd.">
                <Input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={l.quantity}
                  onChange={(e) => patch(i, { quantity: Number(e.target.value) })}
                />
              </Field>
              <Field label="Preço unitário">
                <MoneyInput
                  value={l.unitPriceCents}
                  onChange={(v) => patch(i, { unitPriceCents: v })}
                />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={lines.length === 1}
                onClick={() => setLines((prev) => prev.filter((_, k) => k !== i))}
              >
                <Trash2 />
                <span className="sr-only">Remover produto</span>
              </Button>
            </div>
          ))}
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLines((prev) => [...prev, blank()])}
            >
              <Plus /> Adicionar produto
            </Button>
            <span className="text-muted-foreground text-xs">Quantidades em múltiplos de 0,5.</span>
          </div>
        </>
      ) : (
        <Field label="Valor recebido">
          <MoneyInput value={amount} onChange={setAmount} />
        </Field>
      )}
      <div className="flex justify-end gap-2">
        {entry && (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Ignorar esta mensagem
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          disabled={!valid}
          onClick={() =>
            onSave(
              kind === 'order'
                ? { kind: 'order', lines }
                : { kind: 'payment', amountCents: amount },
            )
          }
        >
          {entry ? 'Atualizar' : 'Salvar'}
        </Button>
      </div>
    </div>
  );
}

/**
 * Brings a customer's history from an exported WhatsApp conversation (folder with the .txt and
 * the media). The admin goes through the messages, marks which are orders or payments, reviews
 * the result and only then is anything written (same commit as the spreadsheet import).
 * The chat itself is read in the browser and never sent to the server.
 */
export function WhatsappImport({ customer }: { customer: Customer }) {
  const { data: allProducts } = useProducts();
  const { data: insights } = useCustomerInsights(customer.id);
  const commit = useCommitImport();
  const folderRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [media, setMedia] = useState<Map<string, File>>(new Map());
  const [index, setIndex] = useState(0);
  const [entries, setEntries] = useState<Entries>({});
  const [method, setMethod] = useState<ReceivedMethod>('PIX');
  const [openingCents, setOpeningCents] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<ImportCommitResult | null>(null);

  const products = useMemo(() => (allProducts ?? []).filter((p) => p.active), [allProducts]);
  const productName = (id: string) => allProducts?.find((p) => p.id === id)?.name ?? 'Produto';
  const r = useMemo(() => review(messages, entries), [messages, entries]);
  const ordersPaged = usePaged(r.orders, 8, messages);
  const paymentsPaged = usePaged(r.payments, 8, messages);

  const message = messages[index];
  const hasOpening = (insights?.openingBalanceCents ?? 0) > 0;
  const open = r.ordersCents + openingCents - r.paymentsCents;
  const classified = Object.keys(entries).length;

  async function onFolder(files: FileList | null) {
    if (!files || files.length === 0) return;
    const folder = readChatFolder(files);
    if (!folder.chat) {
      setError('Nenhum arquivo .txt na pasta. Escolha a pasta da conversa exportada do WhatsApp.');
      return;
    }
    const parsed = parseChat(await folder.chat.text());
    if (parsed.length === 0) {
      setError('Não encontrei mensagens nesse arquivo. O formato não é o do WhatsApp exportado.');
      return;
    }
    setError(null);
    setFileName(folder.chat.name);
    setMessages(parsed);
    setMedia(folder.media);
    setEntries({});
    setOpeningCents(0);
    setIndex(0);
    setResult(null);
    setFailure(null);
  }

  function save(e: Entry) {
    if (!message) return;
    // Stays on this message: the admin moves on when ready (e.g. after listening again).
    setEntries((prev) => ({ ...prev, [message.id]: e }));
    toast.success('Mensagem marcada');
  }

  function clear() {
    if (!message) return;
    setEntries((prev) => {
      const { [message.id]: _removed, ...rest } = prev;
      return rest;
    });
  }

  function nextUnclassified() {
    const next = messages.findIndex((m, i) => i > index && !entries[m.id]);
    setIndex(next === -1 ? messages.length - 1 : next);
  }

  async function runImport() {
    setFailure(null);
    try {
      const done = await commit.mutateAsync(
        toCommit(customer.id, r, method, hasOpening ? 0 : openingCents),
      );
      setResult(done);
      toast.success('Conversa importada');
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'Não foi possível importar');
    }
  }

  if (result) {
    return (
      <Card>
        <CardContent className="flex items-center gap-3 p-5">
          <CheckCircle2 className="text-success size-5" />
          <p className="text-sm">
            Importação concluída: {result.ordersCreated} pedidos, {result.paymentsCreated}{' '}
            pagamentos{result.openingBalanceCreated ? ' e saldo anterior' : ''}.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Importar conversa do WhatsApp</CardTitle>
          <CardDescription>
            Escolha a pasta da conversa exportada (o .txt e as mídias). Você marca o que é pedido ou
            pagamento e revisa antes de gravar. A conversa é lida no seu navegador e não é enviada;
            só o que você confirmar vira pedido ou pagamento de {customer.name}.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={folderRef}
              type="file"
              className="hidden"
              // @ts-expect-error non-standard attribute for picking a folder
              webkitdirectory=""
              onChange={(e) => {
                void onFolder(e.target.files);
                e.target.value = '';
              }}
            />
            <Button variant="outline" onClick={() => folderRef.current?.click()}>
              <FolderOpen /> Escolher pasta da conversa
            </Button>
            <span className="text-muted-foreground text-sm">
              {fileName
                ? `${fileName} · ${plural(messages.length, 'mensagem', 'mensagens')}`
                : 'Nada é gravado até você confirmar.'}
            </span>
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}

          {message && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-muted-foreground text-xs font-medium uppercase">
                  Mensagem {index + 1} de {messages.length} · {classified} marcadas
                </p>
                <Badge variant="info">{message.sender}</Badge>
              </div>
              <p className="text-muted-foreground -mt-1 text-sm">
                {dateBR(message.date)} às {message.time}
              </p>
              {message.media ? (
                <MediaView media={message.media} file={media.get(message.media.fileName)} />
              ) : (
                <p className="rounded-md border p-3 text-sm whitespace-pre-wrap">{message.text}</p>
              )}
              <Classifier
                key={message.id}
                products={products}
                entry={entries[message.id]}
                onSave={save}
                onClear={clear}
              />
              <div className="flex items-center justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index === 0}
                  onClick={() => setIndex(index - 1)}
                >
                  <ChevronLeft /> Anterior
                </Button>
                <Button variant="outline" size="sm" onClick={nextUnclassified}>
                  Próxima sem marcar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={index >= messages.length - 1}
                  onClick={() => setIndex(index + 1)}
                >
                  Próxima <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {messages.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Revisão antes de gravar</CardTitle>
            <CardDescription>
              Mensagens do mesmo dia viram um único pedido. O preço de cada produto foi escolhido em
              cada mensagem.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <section className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">Pedidos ({r.orders.length})</h3>
              {r.orders.length === 0 ? (
                <p className="text-muted-foreground text-sm">Nenhum pedido marcado.</p>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <Thead>
                      <Tr>
                        <Th>Data</Th>
                        <Th>Itens</Th>
                        <Th className="text-right">Total</Th>
                      </Tr>
                    </Thead>
                    <tbody>
                      {ordersPaged.items.map((o) => (
                        <Tr key={o.date}>
                          <Td>{dateBR(o.date)}</Td>
                          <Td>
                            {o.items
                              .map(
                                (i) =>
                                  `${qty(i.quantity)}× ${productName(i.productId)} (${brl(i.unitPriceCents)})`,
                              )
                              .join(' · ')}
                          </Td>
                          <Td className="text-right">{brl(o.totalCents)}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                  <Pagination {...ordersPaged.pagination} />
                </div>
              )}
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Pagamentos ({r.payments.length})</h3>
                {r.payments.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Nenhum pagamento marcado.</p>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <Thead>
                        <Tr>
                          <Th>Data</Th>
                          <Th className="text-right">Valor</Th>
                        </Tr>
                      </Thead>
                      <tbody>
                        {paymentsPaged.items.map((p, i) => (
                          <Tr key={`${p.date}-${i}`}>
                            <Td>{dateBR(p.date)}</Td>
                            <Td className="text-right">{brl(p.amountCents)}</Td>
                          </Tr>
                        ))}
                      </tbody>
                    </Table>
                    <Pagination {...paymentsPaged.pagination} />
                  </div>
                )}
                <Field
                  label="Forma de pagamento dos recebimentos"
                  hint="A conversa não informa; vale para todos."
                >
                  <Select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as ReceivedMethod)}
                  >
                    {(Object.keys(RECEIVED_METHOD_LABEL) as ReceivedMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {RECEIVED_METHOD_LABEL[m]}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Saldo anterior</h3>
                {hasOpening ? (
                  <p className="text-muted-foreground text-sm">
                    Este cliente já tem saldo anterior no sistema.
                  </p>
                ) : (
                  <Field
                    label="Dívida de antes da conversa (opcional)"
                    hint="Deixe R$ 0,00 se não houver."
                  >
                    <MoneyInput value={openingCents} onChange={setOpeningCents} />
                  </Field>
                )}
              </div>
            </section>

            {(r.problems.length > 0 || failure) && (
              <section className="flex flex-col gap-1.5">
                {failure && (
                  <p className="text-destructive flex items-start gap-1.5 text-sm">
                    <XCircle className="mt-0.5 size-4 shrink-0" /> {failure}
                  </p>
                )}
                {r.problems.map((m) => (
                  <p key={m} className="text-destructive flex items-start gap-1.5 text-sm">
                    <XCircle className="mt-0.5 size-4 shrink-0" /> {m}
                  </p>
                ))}
              </section>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <p className="text-muted-foreground text-sm">
                Após importar, o cliente ficará com <strong>{brl(Math.max(open, 0))}</strong> em
                aberto dessa importação (pedidos {brl(r.ordersCents)}, pagamentos{' '}
                {brl(r.paymentsCents)}).
              </p>
              <Button
                onClick={() => setConfirming(true)}
                disabled={r.problems.length > 0 || commit.isPending}
              >
                {commit.isPending && <Loader2 className="animate-spin" />}
                {commit.isPending ? 'Importando…' : 'Importar'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Você validou as informações da conversa?"
        description={`Serão gravados ${plural(r.orders.length, 'pedido', 'pedidos')} (${brl(r.ordersCents)}) e ${plural(r.payments.length, 'pagamento', 'pagamentos')} (${brl(r.paymentsCents)}) para ${customer.name}${!hasOpening && openingCents > 0 ? `, mais o saldo anterior de ${brl(openingCents)}` : ''}. Os pedidos entram como entregues e a prazo. Depois de gravado, não há como desfazer a importação de uma vez.`}
        confirmLabel="Sim, validei e quero importar"
        pending={commit.isPending}
        onConfirm={() => {
          setConfirming(false);
          void runImport();
        }}
      />
    </>
  );
}
