/**
 * Reads the admin's manual customer sheet (the layout `GET /reports/export` also produces):
 *
 *   CLIENTE | <name>
 *   No | Data do Pedido | Produto/Valor | <product columns...> | [obs] | No | Data | Valor | [obs]
 *   ... one order per row on the left, payments on the right, "Balanço" block under the payments.
 *
 * Pure functions over a grid of cells: no I/O, no database.
 */

export type Cell = string | number | Date | null;

/** Converts whatever exceljs gives for a cell (formula, rich text, link...) into a plain value. */
export function normalizeCell(raw: unknown): Cell {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) return raw;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t === '' ? null : t;
  }
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if ('result' in o) return normalizeCell(o.result);
    if (Array.isArray(o.richText)) {
      return normalizeCell((o.richText as { text: string }[]).map((t) => t.text).join(''));
    }
    if ('text' in o) return normalizeCell(o.text);
  }
  return null;
}

/** Lowercase, no accents, no dots, single spaces: "Balanço" -> "balanco", "abr." -> "abr". */
export const fold = (v: unknown): string =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** "R$ 1.234,56", "-R$ 3.500,00", 54 (reais) -> cents. null when it is not an amount. */
export function parseMoneyCents(v: Cell): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) : null;
  if (typeof v !== 'string') return null;
  const s = v.replace(/R\$|\s/gi, '');
  if (!/^[-(]?[\d.,]+\)?$/.test(s)) return null;
  const negative = s.startsWith('-') || s.startsWith('(');
  let digits = s.replace(/[-()]/g, '');
  if (digits.includes(',')) digits = digits.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(digits)) digits = digits.replace(/\./g, '');
  const n = Number(digits);
  if (!Number.isFinite(n)) return null;
  const c = Math.round(n * 100);
  return negative ? -c : c;
}

export interface ParsedDate {
  /** null when the sheet has no year ("14/05"). */
  year: number | null;
  month: number;
  day: number;
}

const MONTHS: Record<string, number> = {
  jan: 1,
  fev: 2,
  mar: 3,
  abr: 4,
  mai: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  set: 9,
  out: 10,
  nov: 11,
  dez: 12,
};

const validDay = (y: number | null, m: number, d: number) => {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y ?? 2000, m - 1, d));
  return probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
};

const fullYear = (y: string) => (y.length <= 2 ? 2000 + Number(y) : Number(y));

/** Accepts real dates, "21/abr./26", "2/ago./26", "14/05", "14/05/2026" and "2026-05-14". */
export function parseSheetDate(v: Cell): ParsedDate | null {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return null;
    return { year: v.getUTCFullYear(), month: v.getUTCMonth() + 1, day: v.getUTCDate() };
  }
  if (typeof v !== 'string') return null;
  const s = fold(v).replace(/\s/g, '');

  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return validDay(y, mo, d) ? { year: y, month: mo, day: d } : null;
  }
  m = /^(\d{1,2})[/-]([a-z]{3,})[/-](\d{2,4})$/.exec(s);
  if (m) {
    const mo = MONTHS[m[2].slice(0, 3)];
    const [y, d] = [fullYear(m[3]), Number(m[1])];
    return mo && validDay(y, mo, d) ? { year: y, month: mo, day: d } : null;
  }
  m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(s);
  if (m) {
    const [d, mo] = [Number(m[1]), Number(m[2])];
    const y = m[3] ? fullYear(m[3]) : null;
    return validDay(y, mo, d) ? { year: y, month: mo, day: d } : null;
  }
  return null;
}

export const toIso = (y: number, m: number, d: number) =>
  `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

export interface RawOrder {
  no: number;
  row: number;
  date: ParsedDate | null;
  totalCents: number | null;
  /** Quantity per product column (only > 0). */
  quantities: { column: number; quantity: number }[];
  note: string | null;
}

export interface RawPayment {
  row: number;
  date: ParsedDate;
  amountCents: number;
}

export interface RawSheet {
  customerName: string | null;
  productColumns: { column: number; header: string }[];
  orders: RawOrder[];
  payments: RawPayment[];
  balance: {
    ordersCents: number | null;
    previousCents: number | null;
    paidCents: number | null;
    totalCents: number | null;
  };
  /** Sum of each product column as typed in the sheet's "Total" row. */
  quantityTotals: Map<number, number>;
  /** false when the header row (No / Data do Pedido) was not found. */
  recognized: boolean;
  warnings: string[];
}

const toInt = (v: Cell): number | null => {
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^\d+$/.test(v)) return Number(v);
  return null;
};

/** 2, 0.5 or "0,5" (the sheet may hold text) -> number; null when it is not a quantity. */
export const parseQuantity = (v: Cell): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && /^\d+([.,]\d+)?$/.test(v)) return Number(v.replace(',', '.'));
  return null;
};

const text = (v: Cell): string | null => (typeof v === 'string' ? v : null);

/** `get(row, col)` is 1-indexed and returns a normalized cell. */
export function parseGrid(
  get: (row: number, col: number) => Cell,
  rowCount: number,
  colCount: number,
): RawSheet {
  const out: RawSheet = {
    customerName: null,
    productColumns: [],
    orders: [],
    payments: [],
    balance: { ordersCents: null, previousCents: null, paidCents: null, totalCents: null },
    quantityTotals: new Map(),
    recognized: false,
    warnings: [],
  };

  // Customer: the cell right of "CLIENTE".
  find: for (let r = 1; r <= Math.min(rowCount, 10); r++) {
    for (let c = 1; c <= colCount; c++) {
      if (fold(get(r, c)) !== 'cliente') continue;
      for (let k = c + 1; k <= colCount; k++) {
        const name = text(get(r, k));
        if (name) {
          out.customerName = name;
          break find;
        }
      }
    }
  }

  // Header row: "No" in column A and "Data..." in column B.
  let headerRow = 0;
  for (let r = 1; r <= Math.min(rowCount, 15); r++) {
    if (fold(get(r, 1)) === 'no' && fold(get(r, 2)).startsWith('data')) {
      headerRow = r;
      break;
    }
  }
  if (!headerRow) return out;
  out.recognized = true;

  // Payments block starts at the second "No" of the header.
  let payNo = 0;
  for (let c = 4; c <= colCount; c++) {
    if (fold(get(headerRow, c)) === 'no') {
      payNo = c;
      break;
    }
  }
  if (!payNo) out.warnings.push('Bloco de pagamentos não encontrado no cabeçalho');

  let noteColumn = 0;
  for (let c = 4; c <= (payNo ? payNo - 1 : colCount); c++) {
    const header = text(get(headerRow, c));
    if (!header) continue;
    if (fold(header) === 'obs') noteColumn = c;
    else out.productColumns.push({ column: c, header });
  }

  let ordersEnded = false;
  for (let r = headerRow + 1; r <= rowCount; r++) {
    if (!ordersEnded) {
      if (fold(get(r, 2)) === 'total') {
        ordersEnded = true;
        for (const pc of out.productColumns) {
          const q = get(r, pc.column);
          const n = parseQuantity(q);
          if (n !== null) out.quantityTotals.set(pc.column, n);
        }
      } else {
        const no = toInt(get(r, 1));
        if (no !== null) {
          const quantities = out.productColumns.flatMap((pc) => {
            const q = get(r, pc.column);
            const n = parseQuantity(q);
            return n !== null && n > 0 ? [{ column: pc.column, quantity: n }] : [];
          });
          const date = parseSheetDate(get(r, 2));
          const totalCents = parseMoneyCents(get(r, 3));
          if (date || totalCents !== null || quantities.length > 0) {
            out.orders.push({
              no,
              row: r,
              date,
              totalCents,
              quantities,
              note: noteColumn ? text(get(r, noteColumn)) : null,
            });
          }
        }
      }
    }

    if (!payNo) continue;
    const label = fold(get(r, payNo));
    if (label.startsWith('total')) {
      // The value sits to the right of the label (its position changes if cells are merged).
      let value: number | null = null;
      for (let c = payNo + 1; c <= Math.min(payNo + 3, colCount) && value === null; c++) {
        value = parseMoneyCents(get(r, c));
      }
      if (label === 'total pedidos') out.balance.ordersCents = value;
      else if (label === 'total anterior') out.balance.previousCents = value;
      else if (label === 'total pago')
        out.balance.paidCents = value === null ? null : Math.abs(value);
      else if (label === 'total') out.balance.totalCents = value;
      continue;
    }
    const date = parseSheetDate(get(r, payNo + 1));
    const amountCents = parseMoneyCents(get(r, payNo + 2));
    if (date && amountCents !== null && amountCents > 0) {
      out.payments.push({ row: r, date, amountCents });
    } else if (date && amountCents !== null && amountCents < 0) {
      out.warnings.push(`Linha ${r}: pagamento com valor negativo ignorado`);
    } else if (!date && amountCents !== null && amountCents > 0 && toInt(get(r, payNo)) !== null) {
      out.warnings.push(`Linha ${r}: pagamento de valor sem data ignorado`);
    }
  }
  return out;
}
