import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import {
  LIMITS,
  type ImportCommitResult,
  type ImportIssue,
  type ReceivedMethod,
} from '@orders/shared';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { MoneyInput } from '@/components/shared/money-input';
import { Pagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { CustomerSelect } from '@/features/customers/customer-select';
import { brl, dateBR, plural, qty } from '@/lib/format';
import { RECEIVED_METHOD_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { analyze, type SheetState } from './sheet-model';

const Check = ({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) => (
  <input
    type="checkbox"
    className="accent-primary size-4"
    checked={checked}
    aria-label={label}
    onChange={(e) => onChange(e.target.checked)}
  />
);

function Issues({ items }: { items: ImportIssue[] }) {
  return (
    <>
      {items.map((i) => (
        <p
          key={i.message}
          className={cn('text-xs', i.level === 'error' ? 'text-destructive' : 'text-warning')}
        >
          {i.message}
        </p>
      ))}
    </>
  );
}

const fold = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export function SheetCard({
  state,
  onChange,
  productName,
  result,
  failure,
  importing,
  onImport,
  lockedCustomerName,
}: {
  state: SheetState;
  onChange: (next: SheetState) => void;
  productName: (id: string) => string;
  result?: ImportCommitResult;
  failure?: string;
  importing: boolean;
  onImport: () => void;
  /** Import from the customer's own page: the customer is fixed, no picker. */
  lockedCustomerName?: string;
}) {
  const p = state.preview;
  const [ordersPage, setOrdersPage] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const lastPage = Math.max(1, Math.ceil(p.orders.length / 15));
  const page = Math.min(ordersPage, lastPage);
  const first = (page - 1) * 15;
  const a = analyze(state, productName);
  const set = (patch: Partial<SheetState>) => onChange({ ...state, ...patch });
  const toggle = (list: boolean[], i: number, v: boolean) => list.map((x, k) => (k === i ? v : x));

  if (result) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-5">
          <CheckCircle2 className="text-success size-5" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">{result.customerName}: importação concluída</p>
            <p className="text-muted-foreground text-sm">
              {result.ordersCreated} pedidos, {result.paymentsCreated} pagamentos
              {result.openingBalanceCreated ? ' e saldo anterior' : ''}
              {result.customerCreated ? ' (cliente novo criado)' : ''}.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/admin/customers/$id" params={{ id: result.customerId }}>
              Ver cliente
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Aba "{p.sheetName}"</CardTitle>
            <CardDescription>
              {p.orders.length} pedidos, {p.payments.length} pagamentos lidos
            </CardDescription>
          </div>
          <Badge variant={a.canImport ? 'success' : 'danger'}>
            {a.canImport ? 'Pronta para importar' : 'Precisa de ajustes'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {/* Customer */}
        {lockedCustomerName ? (
          <p className="text-sm">
            Importando para <strong>{lockedCustomerName}</strong>.
            {p.customerName && fold(p.customerName) !== fold(lockedCustomerName) && (
              <span className="text-warning mt-1 flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Esta aba é de "{p.customerName}
                ", não de {lockedCustomerName}. Confirme que escolheu a aba certa.
              </span>
            )}
          </p>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2">
            <Field label="Cliente">
              <Select
                value={state.customerMode}
                onChange={(e) => set({ customerMode: e.target.value as 'existing' | 'create' })}
              >
                <option value="existing">Cliente já cadastrado</option>
                <option value="create">Cadastrar como novo cliente</option>
              </Select>
            </Field>
            {state.customerMode === 'existing' ? (
              <Field
                label="Cadastro"
                hint={
                  p.customerMatch
                    ? `Encontrado pelo nome da planilha: "${p.customerName}".`
                    : `Nenhum cliente com o nome "${p.customerName ?? ''}".`
                }
              >
                <CustomerSelect value={state.customer} onChange={(c) => set({ customer: c })} />
              </Field>
            ) : (
              <Field label="Nome do novo cliente">
                <Input
                  maxLength={LIMITS.personName}
                  value={state.newName}
                  onChange={(e) => set({ newName: e.target.value })}
                />
              </Field>
            )}
          </section>
        )}

        {/* Prices */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">Preços usados nos pedidos</h3>
          <p className="text-muted-foreground text-sm">
            A planilha só tem quantidades e totais; os preços abaixo foram deduzidos dos totais. Se
            algum estiver errado, corrija aqui e os totais são recalculados.
          </p>
          {state.tiers.map((t, ti) => (
            <div key={ti} className="bg-muted/40 flex flex-col gap-3 rounded-md border p-3">
              <p className="text-sm font-medium">
                Pedidos nº {t.firstNo} a {t.lastNo} ({t.count})
                {t.source === 'system' && (
                  <Badge variant="warning" className="ml-2">
                    sem correspondência: preço atual do sistema
                  </Badge>
                )}
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.keys(t.prices).map((pid) => (
                  <Field key={pid} label={productName(pid)}>
                    <MoneyInput
                      value={t.prices[pid] ?? 0}
                      onChange={(v) =>
                        set({
                          tiers: state.tiers.map((x, k) =>
                            k === ti ? { ...x, prices: { ...x.prices, [pid]: v } } : x,
                          ),
                        })
                      }
                    />
                  </Field>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Orders */}
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Pedidos</h3>
          <div className="rounded-md border">
            <Table>
              <Thead>
                <Tr>
                  <Th className="w-10" />
                  <Th>Nº</Th>
                  <Th>Data</Th>
                  <Th>Itens</Th>
                  <Th className="text-right">Planilha</Th>
                  <Th className="text-right">Calculado</Th>
                  <Th>Situação</Th>
                </Tr>
              </Thead>
              <tbody>
                {p.orders.slice(first, first + 15).map((o, k) => {
                  const i = first + k;
                  const v = a.rows[i];
                  if (!v) return null;
                  return (
                    <Tr
                      key={o.row}
                      className={cn(
                        !v.on && 'opacity-50',
                        v.blocking && v.on && 'bg-destructive-soft/40',
                      )}
                    >
                      <Td>
                        <Check
                          checked={v.on}
                          label={`Importar pedido ${o.no}`}
                          onChange={(c) => set({ orderOn: toggle(state.orderOn, i, c) })}
                        />
                      </Td>
                      <Td>{o.no}</Td>
                      <Td>{dateBR(o.date)}</Td>
                      <Td>
                        {o.items
                          .map((it) => `${qty(it.quantity)}× ${productName(it.productId)}`)
                          .join(' · ')}
                      </Td>
                      <Td className="text-right">
                        {o.sheetTotalCents === null ? '—' : brl(o.sheetTotalCents)}
                      </Td>
                      <Td className="text-right">{brl(v.computedCents)}</Td>
                      <Td>
                        {v.blocking ? (
                          <span className="text-destructive flex items-start gap-1 text-xs">
                            <XCircle className="mt-0.5 size-3.5 shrink-0" /> {v.blocking}
                          </span>
                        ) : o.duplicate ? (
                          <Badge variant="warning">Possível duplicata</Badge>
                        ) : (
                          <Badge variant="success">OK</Badge>
                        )}
                        <Issues
                          items={o.issues.filter((x) => x.level === 'warning' && !o.duplicate)}
                        />
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={15} total={p.orders.length} onPage={setOrdersPage} />
          </div>
          {p.ignoredRows.map((r) => (
            <p key={r.row} className="text-warning flex items-start gap-1.5 text-sm">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {r.reason} Foi ignorada.
            </p>
          ))}
        </section>

        {/* Payments + opening balance */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Pagamentos</h3>
            {p.payments.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nenhum pagamento na planilha.</p>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <Thead>
                    <Tr>
                      <Th className="w-10" />
                      <Th>Data</Th>
                      <Th className="text-right">Valor</Th>
                    </Tr>
                  </Thead>
                  <tbody>
                    {p.payments.map((pay, i) => (
                      <Tr key={pay.row} className={cn(!state.paymentOn[i] && 'opacity-50')}>
                        <Td>
                          <Check
                            checked={state.paymentOn[i] ?? false}
                            label={`Importar pagamento de ${dateBR(pay.date)}`}
                            onChange={(c) => set({ paymentOn: toggle(state.paymentOn, i, c) })}
                          />
                        </Td>
                        <Td>
                          {dateBR(pay.date)}
                          {pay.dateInferred && (
                            <Badge variant="info" className="ml-2">
                              ano deduzido
                            </Badge>
                          )}
                          <Issues items={pay.issues} />
                        </Td>
                        <Td className="text-right">{brl(pay.amountCents)}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            )}
            <Field
              label="Forma de pagamento dos recebimentos"
              hint="A planilha não informa; vale para todos os pagamentos desta aba."
            >
              <Select
                value={state.method}
                onChange={(e) => set({ method: e.target.value as ReceivedMethod })}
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
            {p.openingBalance ? (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-primary mt-0.5 size-4"
                  checked={state.openingOn}
                  disabled={p.customerHasOpeningBalance}
                  onChange={(e) => set({ openingOn: e.target.checked })}
                />
                <span>
                  Lançar o "Total Anterior" de <strong>{brl(p.openingBalance.amountCents)}</strong>{' '}
                  como saldo anterior (dívida de antes), com data de referência{' '}
                  {dateBR(p.openingBalance.referenceDate)}.
                  {p.customerHasOpeningBalance && (
                    <span className="text-warning block">
                      Este cliente já tem saldo anterior no sistema: não é lançado de novo.
                    </span>
                  )}
                </span>
              </label>
            ) : (
              <p className="text-muted-foreground text-sm">A planilha não tem "Total Anterior".</p>
            )}
          </div>
        </section>

        {/* Reconciliation */}
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Conferência com o Balanço da planilha</h3>
          <div className="rounded-md border">
            <Table>
              <Thead>
                <Tr>
                  <Th>Item</Th>
                  <Th className="text-right">Na planilha</Th>
                  <Th className="text-right">Lido (selecionado)</Th>
                  <Th>Resultado</Th>
                </Tr>
              </Thead>
              <tbody>
                {a.reconcile.map((r) => {
                  const fmt = (n: number) => (r.kind === 'money' ? brl(n) : String(n));
                  const diff = r.sheet === null ? null : r.read - r.sheet;
                  return (
                    <Tr key={r.label}>
                      <Td>{r.label}</Td>
                      <Td className="text-right">{r.sheet === null ? '—' : fmt(r.sheet)}</Td>
                      <Td className="text-right">{fmt(r.read)}</Td>
                      <Td>
                        {diff === null ? (
                          <span className="text-muted-foreground text-xs">
                            sem valor na planilha
                          </span>
                        ) : diff === 0 ? (
                          <Badge variant="success">Confere</Badge>
                        ) : (
                          <Badge variant="warning">
                            Diferença de {diff > 0 ? '+' : '−'}
                            {fmt(Math.abs(diff))}
                          </Badge>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <p className="text-muted-foreground text-xs">
            Diferenças não bloqueiam: o bloco "Balanço" da planilha pode estar desatualizado (por
            exemplo, pedidos digitados depois de calcular os totais).
          </p>
        </section>

        {(a.problems.length > 0 || a.warnings.length > 0 || failure) && (
          <section className="flex flex-col gap-1.5">
            {failure && (
              <p className="text-destructive flex items-start gap-1.5 text-sm">
                <XCircle className="mt-0.5 size-4 shrink-0" /> {failure}
              </p>
            )}
            {a.problems.map((m) => (
              <p key={m} className="text-destructive flex items-start gap-1.5 text-sm">
                <XCircle className="mt-0.5 size-4 shrink-0" /> {m}
              </p>
            ))}
            {a.warnings.map((m) => (
              <p key={m} className="text-warning flex items-start gap-1.5 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" /> {m}
              </p>
            ))}
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-muted-foreground text-sm">
            Após importar, o cliente ficará devendo <strong>{brl(Math.max(a.openCents, 0))}</strong>{' '}
            ({a.rows.filter((r) => r.on).length} pedidos, {brl(a.ordersCents)}; pagamentos{' '}
            {brl(a.paymentsCents)}).
          </p>
          <Button onClick={() => setConfirming(true)} disabled={!a.canImport || importing}>
            {importing && <Loader2 className="animate-spin" />}
            {importing ? 'Importando…' : 'Importar esta aba'}
          </Button>
          <ConfirmDialog
            open={confirming}
            onClose={() => setConfirming(false)}
            title="Você validou as informações da planilha?"
            description={`Confira se os pedidos, os preços, os pagamentos e o saldo anterior estão certos. Serão gravados ${plural(a.rows.filter((r) => r.on).length, 'pedido', 'pedidos')} (${brl(a.ordersCents)}) e ${plural(state.paymentOn.filter(Boolean).length, 'pagamento', 'pagamentos')} (${brl(a.paymentsCents)}) para ${lockedCustomerName ?? state.customer?.name ?? state.newName}${a.openingCents > 0 ? `, mais o saldo anterior de ${brl(a.openingCents)}` : ''}. Depois de gravado, não há como desfazer a importação de uma vez.`}
            confirmLabel="Sim, validei e quero importar"
            pending={importing}
            onConfirm={() => {
              setConfirming(false);
              onImport();
            }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
