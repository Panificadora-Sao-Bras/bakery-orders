import { useMemo, useRef, useState } from 'react';
import { Minus, Plus, ShoppingBasket } from 'lucide-react';
import { toast } from 'sonner';
import { criarPedidoSchema, type Cliente, type FormaPagamento, type Pedido } from '@pedidos/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, Input, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ClienteSelect } from '@/features/clientes/cliente-select';
import { useProdutos } from '@/features/produtos/queries';
import { addDias, brl, hojeISO } from '@/lib/format';
import { FORMA_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { useCriarPedido } from './queries';

const FORMAS: FormaPagamento[] = ['DINHEIRO', 'PIX', 'CARTAO', 'A_PRAZO'];

/**
 * Criação de pedido. Mesmo formulário para admin e entregador:
 * o entregador registra no momento da entrega, então "entregue" e (à vista) "pago"
 * já vêm marcados; o admin pode ajustar.
 */
export function PedidoForm({
  modo,
  onCriado,
}: {
  modo: 'admin' | 'entregador';
  onCriado: (p: Pedido) => void;
}) {
  const noCampo = modo === 'entregador';
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [dataEntrega, setDataEntrega] = useState(hojeISO);
  const [forma, setForma] = useState<FormaPagamento>('DINHEIRO');
  const [vencimento, setVencimento] = useState(() => addDias(hojeISO(), 15));
  const [entregue, setEntregue] = useState(noCampo);
  const [pago, setPago] = useState(noCampo);
  const [obs, setObs] = useState('');
  const [qtds, setQtds] = useState<Record<string, number>>({});
  const [erros, setErros] = useState<Record<string, string>>({});
  const idPedido = useRef(crypto.randomUUID()); // evita duplicar em duplo clique/reenvio

  const produtos = useProdutos();
  const criar = useCriarPedido();
  const aPrazo = forma === 'A_PRAZO';

  const linhas = useMemo(
    () => (produtos.data ?? []).filter((p) => (qtds[p.id] ?? 0) > 0),
    [produtos.data, qtds],
  );
  // Só para mostrar: o total oficial é calculado no servidor.
  const total = linhas.reduce((s, p) => s + p.precoAtualCentavos * (qtds[p.id] ?? 0), 0);
  const unidades = linhas.reduce((s, p) => s + (qtds[p.id] ?? 0), 0);

  const setQtd = (id: string, q: number) => {
    setErros({});
    setQtds((s) => ({ ...s, [id]: Math.max(0, Math.min(99999, q)) }));
  };

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const parsed = criarPedidoSchema.safeParse({
      id: idPedido.current,
      clienteId: cliente?.id ?? '',
      dataEntrega,
      formaPagamento: forma,
      dataVencimento: aPrazo ? vencimento : null,
      observacoes: obs,
      entregue,
      pago: !aPrazo && pago,
      itens: linhas.map((p) => ({ produtoId: p.id, quantidade: qtds[p.id] })),
    });
    if (!parsed.success) {
      const m: Record<string, string> = {};
      for (const i of parsed.error.issues) m[String(i.path[0])] ??= i.message;
      if (m.clienteId) m.clienteId = 'Selecione o cliente';
      setErros(m);
      toast.error('Confira os campos destacados');
      return;
    }
    setErros({});
    criar.mutate(parsed.data, {
      onSuccess: (p) => {
        toast.success('Pedido registrado');
        onCriado(p);
      },
    });
  }

  return (
    <form onSubmit={enviar} className={cn('flex flex-col gap-4', !noCampo && 'max-w-3xl')}>
      <Card>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Cliente"
            htmlFor="cliente"
            error={erros.clienteId}
            className="sm:col-span-2"
          >
            <ClienteSelect
              id="cliente"
              value={cliente}
              onChange={setCliente}
              invalido={!!erros.clienteId}
            />
          </Field>
          <Field label="Data da entrega" htmlFor="data" error={erros.dataEntrega}>
            <Input
              id="data"
              type="date"
              value={dataEntrega}
              onChange={(e) => {
                setDataEntrega(e.target.value);
                setErros({});
              }}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Produtos</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-1 pt-3">
          {produtos.isPending && <Skeleton className="h-32" />}
          {produtos.data?.map((p) => {
            const q = qtds[p.id] ?? 0;
            return (
              <div
                key={p.id}
                className={cn(
                  'flex items-center gap-3 rounded-lg border px-3 py-2.5',
                  q > 0 ? 'border-primary/40 bg-primary-soft/50' : 'border-transparent',
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.nome}</p>
                  <p className="text-muted-foreground text-xs">
                    {brl(p.precoAtualCentavos)} / {p.unidade}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={q === 0}
                    onClick={() => setQtd(p.id, q - 1)}
                  >
                    <Minus />
                    <span className="sr-only">Diminuir {p.nome}</span>
                  </Button>
                  <Input
                    aria-label={`Quantidade de ${p.nome}`}
                    inputMode="numeric"
                    className="h-9 w-14 px-1 text-center tabular-nums"
                    value={q}
                    onChange={(e) => setQtd(p.id, Number(e.target.value.replace(/\D/g, '')) || 0)}
                    onFocus={(e) => e.target.select()}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setQtd(p.id, q + 1)}
                  >
                    <Plus />
                    <span className="sr-only">Aumentar {p.nome}</span>
                  </Button>
                </div>
                <p className="w-20 text-right text-sm font-medium tabular-nums">
                  {q > 0 ? brl(q * p.precoAtualCentavos) : ''}
                </p>
              </div>
            );
          })}
          <FieldError message={erros.itens} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pagamento</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="radiogroup"
            aria-label="Forma de pagamento"
          >
            {FORMAS.map((f) => (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={forma === f}
                onClick={() => {
                  setForma(f);
                  setErros({});
                  if (f === 'A_PRAZO') setPago(false);
                  else if (noCampo) setPago(true);
                }}
                className={cn(
                  'h-10 rounded-lg border text-sm font-medium transition-colors',
                  forma === f
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card hover:bg-accent',
                )}
              >
                {FORMA_LABEL[f]}
              </button>
            ))}
          </div>

          {aPrazo && (
            <Field label="Vencimento" htmlFor="venc" error={erros.dataVencimento}>
              <Input
                id="venc"
                type="date"
                min={dataEntrega}
                value={vencimento}
                onChange={(e) => {
                  setVencimento(e.target.value);
                  setErros({});
                }}
              />
            </Field>
          )}

          <div className="flex flex-col gap-2.5 text-sm">
            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={entregue}
                onChange={(e) => setEntregue(e.target.checked)}
              />
              Entrega já realizada
            </label>
            {!aPrazo && (
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  className="accent-primary size-4"
                  checked={pago}
                  onChange={(e) => setPago(e.target.checked)}
                />
                Pagamento já recebido
              </label>
            )}
          </div>

          <Field label="Observações" htmlFor="obs" error={erros.observacoes}>
            <Textarea id="obs" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} />
          </Field>
        </CardContent>
      </Card>

      <FieldError message={criar.error?.message} />

      <div
        className={cn(
          'bg-card flex items-center justify-between gap-4 rounded-xl border p-4 shadow-sm',
          noCampo && 'sticky bottom-24 z-10',
        )}
      >
        <div>
          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <ShoppingBasket className="size-3.5" /> {unidades} {unidades === 1 ? 'item' : 'itens'}
          </p>
          <p className="text-xl font-semibold tabular-nums">{brl(total)}</p>
        </div>
        <Button type="submit" size="lg" disabled={criar.isPending}>
          {criar.isPending ? 'Registrando…' : 'Registrar pedido'}
        </Button>
      </div>
    </form>
  );
}
