// Where the money went in one period, against another one, at three depths: categories, the
// accounts inside a category, and the names of the transactions inside an account.

import { normalizeDescription, type ExpenseTx } from "./analytics";

export interface BreakdownNode {
  key: string;
  name: string;
  value: number;
  /** Share of the level shown (0..1). */
  share: number;
  previous: number;
  /** Relative change vs `previous`, null when there is nothing to compare with. */
  changePct: number | null;
  /** Switched off by the reader: listed, but left out of totals and shares. */
  hidden: boolean;
}

export interface BreakdownPath {
  categoryId?: string;
  accountId?: string;
}

const keyAt = (tx: ExpenseTx, path: BreakdownPath): { key: string; name: string } => {
  if (path.accountId)
    return { key: normalizeDescription(tx.description), name: tx.description.trim() };
  if (path.categoryId) return { key: tx.accountId, name: tx.accountName };
  return { key: tx.categoryId, name: tx.categoryName };
};

export const breakdown = (
  txs: ExpenseTx[],
  months: string[],
  previousMonths: string[],
  path: BreakdownPath = {},
  hidden: ReadonlySet<string> = new Set(),
): { nodes: BreakdownNode[]; total: number; previousTotal: number } => {
  const current = new Set(months);
  const before = new Set(previousMonths);
  const groups = new Map<string, { name: string; value: number; previous: number }>();
  for (const tx of txs) {
    if (path.categoryId && tx.categoryId !== path.categoryId) continue;
    if (path.accountId && tx.accountId !== path.accountId) continue;
    const isCurrent = current.has(tx.month);
    if (!isCurrent && !before.has(tx.month)) continue;
    const { key, name } = keyAt(tx, path);
    const group = groups.get(key) ?? { name, value: 0, previous: 0 };
    if (isCurrent) group.value += tx.amount;
    else group.previous += tx.amount;
    groups.set(key, group);
  }
  const all = [...groups.entries()];
  const shown = all.filter(([key]) => !hidden.has(key));
  const total = shown.reduce((s, [, g]) => s + g.value, 0);
  const previousTotal = shown.reduce((s, [, g]) => s + g.previous, 0);
  const nodes = all
    .filter(([, g]) => g.value > 0)
    .map(([key, g]) => ({
      key,
      ...g,
      hidden: hidden.has(key),
      share: total > 0 && !hidden.has(key) ? g.value / total : 0,
      changePct: g.previous > 0 ? ((g.value - g.previous) / g.previous) * 100 : null,
    }))
    .sort((a, b) => b.value - a.value);
  return { nodes, total, previousTotal };
};
