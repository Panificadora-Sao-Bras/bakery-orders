import { forwardRef } from 'react';
import type { ClientStatement } from '@orders/shared';
import { BRAND } from '@/lib/brand';
import { brl, dateBR, qty } from '@/lib/format';

const INK = '#1c1a14';
const MUTED = '#6f6a5c';
const ROW = '#efe9da'; // light line under each row
const COLUMNS = '84px 1fr 170px'; // quantity | product | value (spacing only, no borders)

/**
 * What the CUSTOMER receives (PNG on WhatsApp). Purchases read like the paper pad
 * (quantity | product | value) in well-spaced columns, with no inner borders. Fixed width so the image
 * looks the same on any screen; plain colors so the export matches the preview. Nothing
 * internal appears here.
 */
export const ClientStatementCard = forwardRef<
  HTMLDivElement,
  { statement: ClientStatement; showOrders: boolean; generatedOn: string }
>(function ClientStatementCard({ statement: s, showOrders, generatedOn }, ref) {
  const boughtCents = s.products.reduce((sum, p) => sum + p.totalCents, 0) + s.openingInPeriodCents;
  const owes = s.totalCents > 0;

  const rows: { quantity: string; name: string; total: string }[] = [
    ...s.products.map((p) => ({
      quantity: qty(p.quantity),
      name: p.name,
      total: brl(p.totalCents),
    })),
    ...(s.openingInPeriodCents > 0
      ? [{ quantity: '', name: 'Saldo anterior', total: brl(s.openingInPeriodCents) }]
      : []),
  ];

  return (
    <div
      ref={ref}
      style={{ width: 760, color: INK, background: '#ffffff', fontSize: 20, lineHeight: 1.35 }}
      className="p-9"
    >
      <header
        className="flex items-center justify-between gap-4 border-b-2 pb-5"
        style={{ borderColor: '#2e7d32' }}
      >
        <div className="flex items-center gap-3">
          <img src="/logo.svg" alt="" width={56} height={56} />
          <span className="text-2xl font-semibold">{BRAND.name}</span>
        </div>
        <span className="text-lg font-medium" style={{ color: '#2e7d32' }}>
          Resumo de compras
        </span>
      </header>

      <section className="mt-6">
        <p className="text-base" style={{ color: MUTED }}>
          Cliente
        </p>
        <p className="text-4xl font-semibold">{s.customerName}</p>
        <p className="mt-1 text-lg" style={{ color: MUTED }}>
          Período: {dateBR(s.from)} a {dateBR(s.to)}
        </p>
      </section>

      <Block title="Compras no período">
        {rows.length === 0 ? (
          <p className="py-3 text-lg" style={{ color: MUTED, borderBottom: `1px solid ${ROW}` }}>
            Nenhuma compra no período.
          </p>
        ) : (
          <>
            {rows.map((r, i) => (
              <div
                key={i}
                className="grid items-baseline"
                style={{ gridTemplateColumns: COLUMNS, borderBottom: `1px solid ${ROW}` }}
              >
                <span className="py-3 text-2xl font-bold tabular-nums">{r.quantity}</span>
                <span className="py-3">{r.name}</span>
                <span className="py-3 text-right tabular-nums">{r.total}</span>
              </div>
            ))}
            <div
              className="flex items-baseline justify-between py-3 font-semibold"
              style={{ borderBottom: `1px solid ${ROW}` }}
            >
              <span>Total de compras</span>
              <span className="tabular-nums">{brl(boughtCents)}</span>
            </div>
          </>
        )}
      </Block>

      {showOrders && s.orders.length > 0 && (
        <Block title="Pedidos">
          {s.orders.map((o, i) => (
            <Row
              key={i}
              left={dateBR(o.date)}
              mid={
                o.isOpeningBalance
                  ? 'Saldo anterior'
                  : o.items.map((it) => `${qty(it.quantity)}× ${it.name}`).join(' · ')
              }
              right={brl(o.totalCents)}
            />
          ))}
        </Block>
      )}

      <Block title="Pagamentos">
        {s.payments.length === 0 ? (
          <p className="py-3 text-lg" style={{ color: MUTED, borderBottom: '1px solid #efe9da' }}>
            Nenhum pagamento no período.
          </p>
        ) : (
          <>
            {s.payments.map((p, i) => (
              <Row key={i} left={dateBR(p.date)} mid={p.method} right={brl(p.amountCents)} />
            ))}
            <Row left="Total pago" right={brl(s.paidCents)} strong />
          </>
        )}
      </Block>

      <section
        className="mt-7 rounded-xl p-5"
        style={{ background: '#fbf8f1', border: '1px solid #e7dfce' }}
      >
        {s.previousCents > 0 && <Line label="Restante anterior" value={brl(s.previousCents)} />}
        <Line
          label="Compras do período"
          value={`${s.previousCents > 0 ? '+ ' : ''}${brl(s.ordersCents)}`}
        />
        <Line label="Pagamentos" value={`− ${brl(s.paidCents)}`} />
        <div
          className="mt-3 flex items-center justify-between border-t pt-3"
          style={{ borderColor: '#e7dfce' }}
        >
          <span className="text-2xl font-semibold">{owes ? 'Total a pagar' : 'Situação'}</span>
          <span
            className="text-5xl font-bold tabular-nums"
            style={{ color: owes ? '#a8530a' : '#2e7d32' }}
          >
            {owes ? brl(s.totalCents) : 'Quitado'}
          </span>
        </div>
      </section>

      <footer className="mt-6 flex justify-between text-base" style={{ color: MUTED }}>
        <span>{BRAND.name}</span>
        <span>Gerado em {dateBR(generatedOn)}</span>
      </footer>
    </div>
  );
});

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="mb-2 text-base font-semibold tracking-wide uppercase" style={{ color: MUTED }}>
        {title}
      </h3>
      <div style={{ borderTop: '1px solid #e7dfce' }}>{children}</div>
    </section>
  );
}

function Row({
  left,
  mid,
  right,
  strong,
}: {
  left: string;
  mid?: string;
  right: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline gap-4 py-3 ${strong ? 'font-semibold' : ''}`}
      style={{ borderBottom: '1px solid #efe9da' }}
    >
      <span className="shrink-0">{left}</span>
      <span className="min-w-0 flex-1 text-lg" style={{ color: MUTED }}>
        {mid}
      </span>
      <span className="shrink-0 tabular-nums">{right}</span>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
