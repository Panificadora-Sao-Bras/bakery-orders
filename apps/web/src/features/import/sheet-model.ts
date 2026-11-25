import {
  lineCents,
  type Customer,
  ImportCommitInput,
  ImportIssue,
  ImportPriceTier,
  ImportSheetPreview,
  ReceivedMethod,
} from '@orders/shared';
import { LIMITS } from '@orders/shared';

/** What the admin is editing for one sheet (starts as the server's suggestion). */
export interface SheetState {
  preview: ImportSheetPreview;
  customerMode: 'existing' | 'create';
  customer: Customer | null;
  newName: string;
  tiers: ImportPriceTier[];
  orderOn: boolean[];
  paymentOn: boolean[];
  openingOn: boolean;
  method: ReceivedMethod;
}

const hasError = (issues: ImportIssue[]) => issues.some((i) => i.level === 'error');

export function initialState(p: ImportSheetPreview, locked?: Customer): SheetState {
  return {
    preview: p,
    customerMode: locked || p.customerMatch ? 'existing' : 'create',
    // The select only needs id and name; the rest is filled by the real customer on commit.
    customer: locked
      ? locked
      : p.customerMatch
        ? {
            ...p.customerMatch,
            document: null,
            phone: null,
            address: null,
            notes: null,
            active: true,
            createdAt: '',
            updatedAt: '',
          }
        : null,
    newName: (p.customerName ?? '').slice(0, LIMITS.personName),
    tiers: p.priceTiers.map((t) => ({ ...t, prices: { ...t.prices } })),
    // Possible duplicates start unchecked so a re-import does not double the orders.
    orderOn: p.orders.map((o) => !o.duplicate && !hasError(o.issues)),
    paymentOn: p.payments.map(() => true),
    // A customer has at most one opening balance: if there is one, it starts off.
    openingOn: !!p.openingBalance && !p.customerHasOpeningBalance,
    method: 'PIX',
  };
}

export interface OrderView {
  computedCents: number;
  /** Why this order cannot be imported as it is (null = fine). */
  blocking: string | null;
  on: boolean;
}

export interface ReconcileLine {
  label: string;
  sheet: number | null;
  read: number;
  /** quantities are not money */
  kind: 'money' | 'qty';
}

export interface Analysis {
  rows: OrderView[];
  ordersCents: number;
  paymentsCents: number;
  openingCents: number;
  openCents: number;
  problems: string[];
  warnings: string[];
  reconcile: ReconcileLine[];
  canImport: boolean;
}

export function analyze(s: SheetState, productName: (id: string) => string): Analysis {
  const p = s.preview;
  const rows: OrderView[] = p.orders.map((o, i) => {
    const tier = s.tiers[o.tier];
    const computed = o.items.reduce(
      (sum, it) => sum + lineCents(it.quantity, tier?.prices[it.productId] ?? 0),
      0,
    );
    const on = s.orderOn[i] ?? false;
    let blocking: string | null = null;
    const err = o.issues.find((x) => x.level === 'error');
    if (err) blocking = err.message;
    else if (o.sheetTotalCents !== null && computed !== o.sheetTotalCents) {
      blocking = 'O total da planilha não bate com os itens × preços da faixa.';
    }
    return { computedCents: computed, blocking, on };
  });

  const ordersCents = rows.reduce((sum, r) => sum + (r.on ? r.computedCents : 0), 0);
  const paymentsCents = p.payments.reduce(
    (sum, pay, i) => sum + (s.paymentOn[i] ? pay.amountCents : 0),
    0,
  );
  const openingCents = s.openingOn && p.openingBalance ? p.openingBalance.amountCents : 0;
  const openCents = openingCents + ordersCents - paymentsCents;

  const problems: string[] = [];
  const warnings: string[] = [];
  for (const i of p.issues) (i.level === 'error' ? problems : warnings).push(i.message);

  if (s.customerMode === 'existing' && !s.customer) problems.push('Escolha o cliente.');
  if (s.customerMode === 'create' && s.newName.trim().length < 2) {
    problems.push('Informe o nome do novo cliente.');
  }
  rows.forEach((r, i) => {
    if (r.on && r.blocking) {
      problems.push(`Pedido nº ${p.orders[i].no} (linha ${p.orders[i].row}): ${r.blocking}`);
    }
  });
  const selected =
    rows.some((r) => r.on) || s.paymentOn.some(Boolean) || (s.openingOn && !!p.openingBalance);
  if (!selected) problems.push('Nada selecionado para importar.');
  if (paymentsCents > openingCents + ordersCents) {
    const msg =
      'Os pagamentos selecionados somam mais que o saldo importado (pedidos + saldo anterior).';
    if (s.customerMode === 'create') problems.push(msg);
    else warnings.push(`${msg} O sistema só aceita se o cliente tiver outros pedidos em aberto.`);
  }
  if (p.customerHasOpeningBalance && p.openingBalance) {
    warnings.push(
      'Este cliente já tem saldo anterior no sistema; o "Total Anterior" da planilha não será lançado.',
    );
  }

  const reconcile: ReconcileLine[] = [
    { label: 'Total Pedidos', sheet: p.sheetBalance.ordersCents, read: ordersCents, kind: 'money' },
    {
      label: 'Total Anterior',
      sheet: p.sheetBalance.previousCents,
      read: openingCents,
      kind: 'money',
    },
    { label: 'Total Pago', sheet: p.sheetBalance.paidCents, read: paymentsCents, kind: 'money' },
    {
      label: 'Total (a receber)',
      sheet: p.sheetBalance.totalCents,
      read: openCents,
      kind: 'money',
    },
  ];
  for (const [id, sheetQty] of Object.entries(p.sheetBalance.quantityByProduct)) {
    const read = p.orders.reduce(
      (sum, o, i) =>
        sum + (rows[i]?.on ? (o.items.find((it) => it.productId === id)?.quantity ?? 0) : 0),
      0,
    );
    reconcile.push({ label: `Quantidade: ${productName(id)}`, sheet: sheetQty, read, kind: 'qty' });
  }

  return {
    rows,
    ordersCents,
    paymentsCents,
    openingCents,
    openCents,
    problems,
    warnings,
    reconcile,
    canImport: problems.length === 0,
  };
}

export function toCommit(s: SheetState, a: Analysis): ImportCommitInput {
  const p = s.preview;
  return {
    customer:
      s.customerMode === 'existing' && s.customer
        ? { mode: 'existing', id: s.customer.id }
        : { mode: 'create', name: s.newName.trim() },
    paymentMethod: s.method,
    openingBalance: s.openingOn && p.openingBalance ? p.openingBalance : null,
    orders: p.orders.flatMap((o, i) => {
      const view = a.rows[i];
      if (!view?.on || !o.date) return [];
      return [
        {
          date: o.date,
          expectedTotalCents: view.computedCents,
          note: o.note,
          items: o.items.map((it) => ({
            productId: it.productId,
            quantity: it.quantity,
            unitPriceCents: s.tiers[o.tier]?.prices[it.productId] ?? 0,
          })),
        },
      ];
    }),
    payments: p.payments.flatMap((pay, i) =>
      s.paymentOn[i] ? [{ date: pay.date, amountCents: pay.amountCents }] : [],
    ),
  };
}
