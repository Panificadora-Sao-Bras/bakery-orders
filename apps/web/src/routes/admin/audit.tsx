import { Link, createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { ScrollText } from 'lucide-react';
import type { AuditEntry } from '@orders/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { ClearFilters, SearchInput } from '@/components/shared/filters';
import { DatePicker } from '@/components/ui/date-picker';
import { Select } from '@/components/ui/input';
import { useDebounced } from '@/lib/use-debounced';
import { Skeleton } from '@/components/ui/skeleton';
import { SortHeader } from '@/components/ui/sort-header';
import { useSort } from '@/lib/use-sort';
import { Table, Td, Th, Thead, Tr } from '@/components/ui/table';
import { useAudit } from '@/features/audit/queries';
import { brl, dateTimeBR } from '@/lib/format';
import {
  AUDIT_ACTION_LABEL,
  DELIVERY_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  ROLE_LABEL,
} from '@/lib/labels';

export const Route = createFileRoute('/admin/audit')({ component: AuditPage });

const FIELD_LABEL: Record<string, string> = {
  name: 'nome',
  phone: 'telefone',
  address: 'endereço',
  notes: 'observações',
  active: 'situação',
  role: 'papel',
  password: 'senha',
};

/** One short line with the useful numbers of an entry (never personal data: the log has none). */
function summary(e: AuditEntry): string {
  const d = e.details ?? {};
  const parts: string[] = [];
  if (Array.isArray(d.fields)) {
    parts.push(`campos: ${d.fields.map((f) => FIELD_LABEL[String(f)] ?? String(f)).join(', ')}`);
  }
  if (typeof d.amountCents === 'number') parts.push(`valor ${brl(d.amountCents)}`);
  if (typeof d.totalCents === 'number') parts.push(`total ${brl(d.totalCents)}`);
  if (typeof d.orders === 'number') parts.push(`${d.orders} pedidos`);
  if (typeof d.payments === 'number') parts.push(`${d.payments} pagamentos`);
  if (typeof d.role === 'string')
    parts.push(`papel ${ROLE_LABEL[d.role as keyof typeof ROLE_LABEL] ?? d.role}`);
  if (typeof d.deliveryStatus === 'string') {
    parts.push(
      DELIVERY_STATUS_LABEL[d.deliveryStatus as keyof typeof DELIVERY_STATUS_LABEL] ??
        d.deliveryStatus,
    );
  }
  if (typeof d.paymentStatus === 'string') {
    parts.push(
      PAYMENT_STATUS_LABEL[d.paymentStatus as keyof typeof PAYMENT_STATUS_LABEL] ?? d.paymentStatus,
    );
  }
  if (typeof d.from === 'string' && typeof d.to === 'string') parts.push(`${d.from} a ${d.to}`);
  return parts.join(' · ');
}

function Target({ e }: { e: AuditEntry }) {
  if (e.entity === 'customer' && e.entityId) {
    return (
      <Link
        to="/admin/customers/$id"
        params={{ id: e.entityId }}
        className="text-primary hover:underline"
      >
        Ver cliente
      </Link>
    );
  }
  if (e.entity === 'order' && e.entityId) {
    return (
      <Link
        to="/admin/orders/$id"
        params={{ id: e.entityId }}
        className="text-primary hover:underline"
      >
        Ver pedido
      </Link>
    );
  }
  return null;
}

function AuditPage() {
  const [page, setPage] = useState(1);
  const { sort, toggle } = useSort<'when' | 'who' | 'what'>({ key: 'when', dir: 'desc' }, ['when']);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const q = useDebounced(search);
  const { data, isPending, isFetching, error } = useAudit({
    page,
    sort,
    q: q.trim() || undefined,
    action: action || undefined,
    from: from || undefined,
    to: to || undefined,
  });
  const filtered = !!(search || action || from || to);
  // Any new filter goes back to the first page.
  const filter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };
  const onSort = (key: 'when' | 'who' | 'what') => {
    toggle(key);
    setPage(1);
  };

  return (
    <>
      <PageHeader
        title="Auditoria"
        description="Quem fez o quê e quando. O registro guarda só identificadores e nomes de campos, nunca os dados pessoais."
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
          <SearchInput
            className="min-w-60"
            placeholder="Buscar por usuário (login) ou ação"
            value={search}
            onChange={filter(setSearch)}
          />
          <div className="w-64">
            <Select
              aria-label="Ação"
              value={action}
              onChange={(e) => filter(setAction)(e.target.value)}
            >
              <option value="">Ação: todas</option>
              {Object.entries(AUDIT_ACTION_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DatePicker aria-label="De" value={from} onChange={filter(setFrom)} />
            <span className="text-muted-foreground text-sm">até</span>
            <DatePicker aria-label="Até" value={to} onChange={filter(setTo)} />
          </div>
          <ClearFilters
            active={filtered}
            onClear={() => {
              setSearch('');
              setAction('');
              setFrom('');
              setTo('');
              setPage(1);
            }}
          />
        </div>
        {isPending && (
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
        )}
        {error && <p className="text-destructive p-4 text-sm">{error.message}</p>}
        {data && data.items.length === 0 && (
          <EmptyState
            icon={ScrollText}
            title={filtered ? 'Nenhum registro encontrado' : 'Nenhum registro ainda'}
            description={
              filtered
                ? 'Ajuste ou limpe os filtros.'
                : 'As ações dos usuários passam a aparecer aqui.'
            }
          />
        )}
        {data && data.items.length > 0 && (
          <div className={isFetching ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Table>
              <Thead>
                <tr>
                  <SortHeader label="Quando" sortKey="when" sort={sort} onSort={onSort} />
                  <SortHeader label="Quem" sortKey="who" sort={sort} onSort={onSort} />
                  <SortHeader label="O que" sortKey="what" sort={sort} onSort={onSort} />
                  <Th className="hidden md:table-cell">Detalhes</Th>
                  <Th className="w-28" />
                </tr>
              </Thead>
              <tbody>
                {data.items.map((e) => (
                  <Tr key={e.id}>
                    <Td className="whitespace-nowrap tabular-nums">{dateTimeBR(e.createdAt)}</Td>
                    <Td className="text-muted-foreground">
                      {e.userLogin ? `@${e.userLogin}` : '—'}
                    </Td>
                    <Td>
                      {e.action === 'auth.login_failed' ? (
                        <Badge variant="warning">{AUDIT_ACTION_LABEL[e.action]}</Badge>
                      ) : e.action === 'customer.anonymize' || e.action === 'customer.export' ? (
                        <Badge variant="info">{AUDIT_ACTION_LABEL[e.action]}</Badge>
                      ) : (
                        (AUDIT_ACTION_LABEL[e.action] ?? e.action)
                      )}
                    </Td>
                    <Td className="text-muted-foreground hidden text-xs md:table-cell">
                      {summary(e)}
                    </Td>
                    <Td className="text-right text-sm">
                      <Target e={e} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPage={setPage}
            />
          </div>
        )}
      </Card>
    </>
  );
}
