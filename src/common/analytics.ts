// Pure spending analytics. Everything here works on a flat list of expense splits
// (positive amount = money spent, negative = refund) so it can be unit tested without a
// database and reused by any page.

export interface ExpenseTx {
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** YYYY-MM. */
  month: string;
  /** Positive = spent, negative = refund. */
  amount: number;
  accountId: string;
  accountName: string;
  /** Top-level expense category this split rolls up to. */
  categoryId: string;
  categoryName: string;
  description: string;
  /** Free-text note on the transaction, when there is one. */
  notes?: string;
}

// ---------------------------------------------------------------------------------------
// Months
// ---------------------------------------------------------------------------------------

/** Every YYYY-MM from `from` to `to`, both inclusive. */
export const monthRange = (from: string, to: string): string[] => {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const [ey, em] = to.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
};

export const shiftMonth = (month: string, delta: number): string => {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
};

/** The `count` months ending at (and including) `end`, oldest first. */
export const lastMonths = (end: string, count: number): string[] =>
  monthRange(shiftMonth(end, -(count - 1)), end);

const sumOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => (xs.length ? sumOf(xs) / xs.length : 0);
const stddev = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const mu = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - mu) ** 2)));
};
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** category id -> month -> amount. */
export const categoryMonthly = (txs: ExpenseTx[]): Map<string, Map<string, number>> => {
  const out = new Map<string, Map<string, number>>();
  for (const tx of txs) {
    const byMonth = out.get(tx.categoryId) ?? new Map<string, number>();
    byMonth.set(tx.month, (byMonth.get(tx.month) ?? 0) + tx.amount);
    out.set(tx.categoryId, byMonth);
  }
  return out;
};

const categoryNames = (txs: ExpenseTx[]): Map<string, string> => {
  const out = new Map<string, string>();
  for (const tx of txs) out.set(tx.categoryId, tx.categoryName);
  return out;
};

// ---------------------------------------------------------------------------------------
// Category trends: what is costing more over time
// ---------------------------------------------------------------------------------------

export interface CategoryTrend {
  categoryId: string;
  name: string;
  /** Spend over the 12 months ending at `end`. */
  last12: number;
  /** Spend over the 12 months before that. */
  prev12: number;
  /** last12 - prev12. */
  change: number;
  /** Relative change vs prev12, null when there is nothing to compare with. */
  changePct: number | null;
  /** Share of all spending in the last 12 months (0..1). */
  share: number;
  /** Share of all spending in the 12 months before (0..1). */
  prevShare: number;
  /** Monthly amounts for the last 12 months, oldest first. */
  spark: number[];
  /** Average monthly spend over the last 12 months. */
  avgMonthly: number;
}

export const categoryTrends = (txs: ExpenseTx[], end: string): CategoryTrend[] => {
  const cur = lastMonths(end, 12);
  const prev = lastMonths(shiftMonth(end, -12), 12);
  const byCat = categoryMonthly(txs);
  const names = categoryNames(txs);

  const rows = [...byCat.entries()].map(([categoryId, byMonth]) => {
    const spark = cur.map((m) => byMonth.get(m) ?? 0);
    const last12 = sumOf(spark);
    const prev12 = sumOf(prev.map((m) => byMonth.get(m) ?? 0));
    return { categoryId, last12, prev12, spark };
  });
  const totalCur = sumOf(rows.map((r) => r.last12));
  const totalPrev = sumOf(rows.map((r) => r.prev12));

  return rows
    .filter((r) => r.last12 !== 0 || r.prev12 !== 0)
    .map((r) => ({
      categoryId: r.categoryId,
      name: names.get(r.categoryId) ?? r.categoryId,
      last12: r.last12,
      prev12: r.prev12,
      change: r.last12 - r.prev12,
      changePct: r.prev12 > 0 ? ((r.last12 - r.prev12) / r.prev12) * 100 : null,
      share: totalCur > 0 ? r.last12 / totalCur : 0,
      prevShare: totalPrev > 0 ? r.prev12 / totalPrev : 0,
      spark: r.spark,
      avgMonthly: r.last12 / 12,
    }))
    .sort((a, b) => b.last12 - a.last12);
};

// ---------------------------------------------------------------------------------------
// Recurring / subscriptions
// ---------------------------------------------------------------------------------------

const MIN_MONTHS_SEEN = 3;
const MAX_CV = 0.2;
/** Two charges are thin evidence, so a yearly bill seen twice has to be steadier. */
const MAX_CV_TWO_CHARGES = 0.1;
/** How far back to look for bills that come less often than monthly. */
const LONG_HISTORY_MONTHS = 36;
/** An account that is one bill under changing names: seen for a while, few charges, steady. */
const MIN_ACCOUNT_MONTHS = 4;
const MAX_ACCOUNT_CHARGES_PER_MONTH = 2.2;
const MAX_ACCOUNT_CV = 0.35;
/** Above this many charges a month, the amounts themselves have to repeat. */
const SPLIT_CHARGES_PER_MONTH = 1.25;

/** Months between two charges. */
type Cadence = 1 | 3 | 6 | 12;

const LONG_CADENCES = [
  { cadence: 3, minCharges: 3 },
  { cadence: 6, minCharges: 3 },
  { cadence: 12, minCharges: 2 },
] as const;

const monthNumber = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
const monthGaps = (months: string[]) =>
  months.slice(1).map((m, i) => monthNumber(m) - monthNumber(months[i]));
const distinctMonths = (txs: ExpenseTx[]) => [...new Set(txs.map((t) => t.month))].sort();

export const normalizeDescription = (d: string) => d.trim().toLowerCase().replace(/\s+/g, " ");

/** The bill a split belongs to: its account when that is billed as a whole, else its name. */
export const billKey = (tx: ExpenseTx, keys: ReadonlySet<string>) => {
  const account = `account:${tx.accountId}`;
  return keys.has(account) ? account : normalizeDescription(tx.description);
};

export interface RecurringItem {
  key: string;
  description: string;
  categoryName: string;
  accountName: string;
  /** Typical charge (median of the charges in the window). */
  typical: number;
  /** Most recent charge. */
  latest: number;
  lastDate: string;
  firstDate: string;
  monthsSeen: number;
  /** Months between charges: monthly, quarterly, half-yearly or yearly. */
  cadence: Cadence;
  /** YYYY-MM when the next charge is expected. */
  nextDue: string;
  /** Annualised cost at the typical amount and cadence. */
  annualCost: number;
  /** Total paid across the whole history (not only the window). */
  totalPaid: number;
  /** Relative change of the latest charge vs the typical one before it, null if flat. */
  priceChangePct: number | null;
  /** Still billed: the next charge is not overdue by a whole month at `end`. */
  active: boolean;
}

/** How often a description is charged, with the charges that show it; null if it is no bill. */
const findCadence = (
  all: ExpenseTx[],
  windowStart: string,
  historyStart: string,
): { cadence: Cadence; charges: ExpenseTx[] } | null => {
  const inWindow = all.filter((t) => t.month >= windowStart);
  if (inWindow.length === 0) return null;
  const months = distinctMonths(inWindow);
  // One charge per month: a description that appears many times a month is shopping, not a bill.
  if (
    months.length >= MIN_MONTHS_SEEN &&
    median(monthGaps(months)) <= 1.5 &&
    inWindow.length <= months.length * 1.5
  )
    return { cadence: 1, charges: inWindow };

  const history = all.filter((t) => t.month >= historyStart);
  const gaps = monthGaps(distinctMonths(history));
  if (history.length !== gaps.length + 1) return null;
  const match = LONG_CADENCES.find(
    (c) => history.length >= c.minCharges && gaps.every((g) => Math.abs(g - c.cadence) <= 1),
  );
  return match ? { cadence: match.cadence, charges: history } : null;
};

const groupBy = (txs: ExpenseTx[], keyOf: (tx: ExpenseTx) => string) => {
  const groups = new Map<string, ExpenseTx[]>();
  for (const tx of txs) {
    const key = keyOf(tx);
    if (!key) continue;
    const g = groups.get(key) ?? [];
    g.push(tx);
    groups.set(key, g);
  }
  for (const g of groups.values()) g.sort((a, b) => a.date.localeCompare(b.date));
  return groups;
};

/** Describes a bill from its charges, or returns null if their amounts are too unsteady. */
const toItem = (
  key: string,
  { cadence, charges }: { cadence: Cadence; charges: ExpenseTx[] },
  all: ExpenseTx[],
  end: string,
  maxCv = charges.length === 2 ? MAX_CV_TWO_CHARGES : MAX_CV,
): RecurringItem | null => {
  const amounts = charges.map((t) => t.amount);
  if (mean(amounts) <= 0) return null;
  // Judge steadiness on the amounts *before* a price step, so a subscription that just
  // went up is still recognised as a subscription.
  const latestTx = charges[charges.length - 1];
  const before = amounts.slice(0, -1);
  const base = before.length >= 2 ? before : amounts;
  const baseMu = mean(base);
  if (baseMu <= 0 || stddev(base) / baseMu > maxCv) return null;

  const typical = median(base);
  const priceChangePct =
    before.length >= 2 && Math.abs(latestTx.amount - typical) / typical > 0.03
      ? ((latestTx.amount - typical) / typical) * 100
      : null;

  return {
    key,
    description: latestTx.description.trim(),
    categoryName: latestTx.categoryName,
    accountName: latestTx.accountName,
    typical,
    latest: latestTx.amount,
    lastDate: latestTx.date,
    firstDate: all[0].date,
    monthsSeen: distinctMonths(charges).length,
    cadence,
    nextDue: shiftMonth(latestTx.month, cadence),
    annualCost: (priceChangePct != null ? latestTx.amount : typical) * (12 / cadence),
    totalPaid: sumOf(all.map((t) => t.amount)),
    priceChangePct,
    active: latestTx.month >= shiftMonth(end, -cadence),
  };
};

/** Whether most charges are one of two amounts, as with a bill and unlike with orders. */
const repeatsAmounts = (txs: ExpenseTx[]) => {
  let left = txs.map((t) => t.amount);
  for (let i = 0; i < 2 && left.length > 0; i += 1) {
    const near = (a: number) => left.filter((b) => Math.abs(a - b) <= a * 0.05).length;
    const common = left.reduce((best, a) => (near(a) > near(best) ? a : best));
    left = left.filter((b) => Math.abs(common - b) > common * 0.05);
  }
  return left.length <= txs.length * 0.25;
};

/**
 * A whole account as one monthly bill ("Gym", "Mobile"): for bills written down under
 * several names or paid in two goes. An account holding two bills side by side is left alone.
 */
const accountBill = (all: ExpenseTx[], end: string, windowStart: string, historyStart: string) => {
  const inWindow = all.filter((t) => t.month >= windowStart);
  const months = distinctMonths(inWindow);
  if (
    months.length < MIN_ACCOUNT_MONTHS ||
    median(monthGaps(months)) > 1.5 ||
    inWindow.length > months.length * MAX_ACCOUNT_CHARGES_PER_MONTH
  )
    return null;

  const named = [...groupBy(all, (t) => normalizeDescription(t.description)).values()]
    .filter((g) => findCadence(g, windowStart, historyStart))
    .map((g) => new Set(g.map((t) => t.month)));
  const sideBySide = named.some((a, i) =>
    named.slice(i + 1).some((b) => [...a].filter((m) => b.has(m)).length >= 2),
  );
  if (sideBySide) return null;
  if (inWindow.length > months.length * SPLIT_CHARGES_PER_MONTH && !repeatsAmounts(inWindow))
    return null;

  const monthly = months.map((month) => {
    const charges = inWindow.filter((t) => t.month === month);
    return { ...charges[charges.length - 1], amount: sumOf(charges.map((t) => t.amount)) };
  });
  const item = toItem(
    `account:${all[0].accountId}`,
    { cadence: 1, charges: monthly },
    all,
    end,
    MAX_ACCOUNT_CV,
  );
  if (!item) return null;
  // Paid in several goes, a month still under way would read as a price drop.
  const split = inWindow.length > months.length;
  return {
    ...item,
    description: item.accountName,
    priceChangePct: split ? null : item.priceChangePct,
    annualCost: split ? item.typical * 12 : item.annualCost,
  };
};

/**
 * Finds charges that repeat with a near-constant amount, monthly or less often. Monthly ones
 * are judged on the last `windowMonths`, longer cycles on the last three years; totals use
 * the whole history up to `end`. Accounts that are a single bill are taken whole, the other
 * charges are grouped by description.
 */
export const detectRecurring = (
  txs: ExpenseTx[],
  end: string,
  windowMonths = 12,
): RecurringItem[] => {
  const windowStart = shiftMonth(end, -(windowMonths - 1));
  const historyStart = shiftMonth(end, -(LONG_HISTORY_MONTHS - 1));
  const paid = txs.filter((t) => t.amount > 0 && t.month <= end);

  const out: RecurringItem[] = [];
  const whole = new Set<string>();
  for (const [accountId, all] of groupBy(paid, (t) => t.accountId)) {
    const item = accountBill(all, end, windowStart, historyStart);
    if (!item) continue;
    out.push(item);
    whole.add(accountId);
  }

  const rest = paid.filter((t) => !whole.has(t.accountId));
  for (const [key, all] of groupBy(rest, (t) => normalizeDescription(t.description))) {
    const found = findCadence(all, windowStart, historyStart);
    const item = found && toItem(key, found, all, end);
    if (item) out.push(item);
  }
  return out.sort((a, b) => b.annualCost - a.annualCost);
};

// ---------------------------------------------------------------------------------------
// Fixed vs variable
// ---------------------------------------------------------------------------------------

export interface FixedVariableMonth {
  month: string;
  fixed: number;
  variable: number;
}

/** Splits each month's spending into committed (recurring items) and everything else. */
export const fixedVsVariable = (
  txs: ExpenseTx[],
  recurringKeys: Set<string>,
  months: string[],
): FixedVariableMonth[] => {
  const fixed = new Map<string, number>();
  const variable = new Map<string, number>();
  for (const tx of txs) {
    const target = recurringKeys.has(billKey(tx, recurringKeys)) ? fixed : variable;
    target.set(tx.month, (target.get(tx.month) ?? 0) + tx.amount);
  }
  return months.map((month) => ({
    month,
    fixed: fixed.get(month) ?? 0,
    variable: variable.get(month) ?? 0,
  }));
};

// ---------------------------------------------------------------------------------------
// Anomalies
// ---------------------------------------------------------------------------------------

export interface Anomaly {
  categoryId: string;
  name: string;
  amount: number;
  /** Mean of the previous 12 months. */
  baseline: number;
  /** How many standard deviations above baseline. */
  zScore: number;
}

/** Categories whose spend in `month` stands well above their own previous-12-month norm. */
export const detectAnomalies = (
  txs: ExpenseTx[],
  month: string,
  { minZ = 1.5, minExtra = 25 }: { minZ?: number; minExtra?: number } = {},
): Anomaly[] => {
  const history = lastMonths(shiftMonth(month, -1), 12);
  const byCat = categoryMonthly(txs);
  const names = categoryNames(txs);
  const out: Anomaly[] = [];
  for (const [categoryId, byMonth] of byCat) {
    const past = history.map((m) => byMonth.get(m) ?? 0);
    // Not enough history to call anything unusual.
    if (past.filter((v) => v !== 0).length < 4) continue;
    const baseline = mean(past);
    const sd = stddev(past);
    const amount = byMonth.get(month) ?? 0;
    const extra = amount - baseline;
    if (extra < minExtra) continue;
    // A perfectly flat category has sd 0: any real jump then counts, with z capped.
    const z = sd > 0 ? extra / sd : extra > minExtra * 2 ? 99 : 0;
    if (z >= minZ)
      out.push({
        categoryId,
        name: names.get(categoryId) ?? categoryId,
        amount,
        baseline,
        zScore: z,
      });
  }
  return out.sort((a, b) => b.amount - b.baseline - (a.amount - a.baseline));
};

// ---------------------------------------------------------------------------------------
// Payees, weekdays, biggest purchases
// ---------------------------------------------------------------------------------------

export interface Payee {
  key: string;
  description: string;
  categoryName: string;
  total: number;
  count: number;
  average: number;
  lastDate: string;
}

export const topPayees = (txs: ExpenseTx[], limit = 20): Payee[] => {
  const groups = new Map<string, Payee>();
  for (const tx of txs) {
    const key = normalizeDescription(tx.description);
    if (!key) continue;
    const g = groups.get(key);
    if (!g) {
      groups.set(key, {
        key,
        description: tx.description.trim(),
        categoryName: tx.categoryName,
        total: tx.amount,
        count: 1,
        average: tx.amount,
        lastDate: tx.date,
      });
    } else {
      g.total += tx.amount;
      g.count += 1;
      if (tx.date > g.lastDate) {
        g.lastDate = tx.date;
        g.categoryName = tx.categoryName;
      }
    }
  }
  return [...groups.values()]
    .map((g) => ({ ...g, average: g.total / g.count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
};

/** 0 = Monday ... 6 = Sunday (ISO order), from a YYYY-MM-DD string, timezone-independent. */
export const weekdayIndex = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
};

export interface WeekdayStat {
  weekday: number;
  total: number;
  count: number;
  /** Average spent on this weekday per calendar week in the period. */
  avgPerDay: number;
}

export const weekdayStats = (txs: ExpenseTx[], from: string, to: string): WeekdayStat[] => {
  const totals = Array.from({ length: 7 }, () => ({ total: 0, count: 0 }));
  for (const tx of txs) {
    if (tx.date < from || tx.date > to) continue;
    const w = weekdayIndex(tx.date);
    totals[w].total += tx.amount;
    totals[w].count += 1;
  }
  // How many of each weekday fall in [from, to], so averages are per occurrence of that day.
  const occurrences = Array<number>(7).fill(0);
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const stop = Date.UTC(ty, tm - 1, td);
  for (let t = start; t <= stop; t += 86_400_000) {
    occurrences[(new Date(t).getUTCDay() + 6) % 7] += 1;
  }
  return totals.map((v, weekday) => ({
    weekday,
    total: v.total,
    count: v.count,
    avgPerDay: occurrences[weekday] ? v.total / occurrences[weekday] : 0,
  }));
};

export interface Purchase extends ExpenseTx {
  /** Charges in the period under the same name; only the biggest one is listed. */
  times: number;
  /** What all of them add up to. */
  timesTotal: number;
}

/** The biggest purchases, one line per name so a repeated charge cannot fill the list. */
export const largestPurchases = (
  txs: ExpenseTx[],
  { limit = 8, exclude = new Set<string>() }: { limit?: number; exclude?: Set<string> } = {},
): Purchase[] => {
  const groups = new Map<string, Purchase>();
  let unnamed = 0;
  for (const tx of [...txs].sort((a, b) => b.amount - a.amount)) {
    if (tx.amount <= 0) continue;
    const name = normalizeDescription(tx.description);
    if (exclude.has(billKey(tx, exclude))) continue;
    const key = name || `__${(unnamed += 1)}`;
    const found = groups.get(key);
    if (found) {
      found.times += 1;
      found.timesTotal += tx.amount;
    } else groups.set(key, { ...tx, times: 1, timesTotal: tx.amount });
  }
  return [...groups.values()].slice(0, limit);
};

// ---------------------------------------------------------------------------------------
// Forecast
// ---------------------------------------------------------------------------------------

export interface ForecastPoint {
  month: string;
  /** Projected net worth. */
  expected: number;
  low: number;
  high: number;
}

/**
 * Projects net worth `horizon` months ahead from the average monthly saving of the last
 * `window` months. The band is the standard deviation of monthly saving, which widens with
 * the square root of time (independent months).
 */
export const forecastNetWorth = (
  netWorth: number,
  monthlySavings: number[],
  endMonth: string,
  horizon = 12,
  window = 12,
): ForecastPoint[] => {
  const recent = monthlySavings.slice(-window);
  if (recent.length === 0) return [];
  const mu = mean(recent);
  const sd = stddev(recent);
  return Array.from({ length: horizon }, (_, i) => {
    const n = i + 1;
    const spread = sd * Math.sqrt(n);
    return {
      month: shiftMonth(endMonth, n),
      expected: netWorth + mu * n,
      low: netWorth + mu * n - spread,
      high: netWorth + mu * n + spread,
    };
  });
};

/**
 * Extra net worth after `n` months from investments compounding at `annualRate` (capped to a
 * sane band so one great or awful year does not run away), on top of the savings projection.
 */
export const marketGrowth = (invested: number, annualRate: number | null, n: number): number => {
  if (invested <= 0 || annualRate == null) return 0;
  const r = Math.max(-0.1, Math.min(0.12, annualRate));
  return invested * (Math.pow(1 + r, n / 12) - 1);
};

/** Months until `target` is reached at `monthlyRate`, null when it never will. */
export const monthsToTarget = (
  current: number,
  target: number,
  monthlyRate: number,
): number | null => {
  if (current >= target) return 0;
  if (monthlyRate <= 0) return null;
  return Math.ceil((target - current) / monthlyRate);
};

export const rollingAverage = (values: number[], window: number): number[] =>
  values.map((_, i) => mean(values.slice(Math.max(0, i - window + 1), i + 1)));

// ---------------------------------------------------------------------------------------
// Category stacks (few colours + "other") and ranking (all categories)
// ---------------------------------------------------------------------------------------

export type StackPeriodicity = "monthly" | "quarterly" | "yearly";

const periodKey = (month: string, periodicity: StackPeriodicity): string => {
  if (periodicity === "monthly") return month;
  if (periodicity === "yearly") return month.slice(0, 4);
  return `${month.slice(0, 4)}-Q${Math.floor((Number(month.slice(5, 7)) - 1) / 3) + 1}`;
};

export interface CategoryStack {
  /** Largest first, at most `top` names; everything else is merged under `otherLabel`. */
  keys: string[];
  rows: Record<string, number | string>[];
  /** Every category in the range, largest first, for a full ranking. */
  ranking: { name: string; value: number; share: number; hidden: boolean }[];
  total: number;
}

/**
 * Stacks spending by period for the biggest `top` categories and folds the rest into one
 * "other" series, so a stacked chart stays readable. The ranking keeps every category.
 */
export const categoryStack = (
  txs: ExpenseTx[],
  from: string,
  to: string,
  periodicity: StackPeriodicity,
  top: number,
  otherLabel: string,
  scale: (value: number, month: string) => number = (v) => v,
  /** Names switched off (a category, or `otherLabel` for the whole rest): not stacked nor
   * counted in the total. Which categories get their own series does not change. */
  hidden: ReadonlySet<string> = new Set(),
): CategoryStack => {
  const inRange = txs.filter((t) => t.month >= from && t.month <= to);
  const byCategory = new Map<string, number>();
  for (const t of inRange)
    byCategory.set(
      t.categoryName,
      (byCategory.get(t.categoryName) ?? 0) + scale(t.amount, t.month),
    );
  const ranked = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const keys = ranked.slice(0, top).map(([name]) => name);
  const hasOther = ranked.length > top;
  const keySet = new Set(keys);
  const isHidden = (name: string) =>
    hidden.has(name) || (!keySet.has(name) && hidden.has(otherLabel));
  const total = ranked.reduce((s, [name, v]) => (isHidden(name) ? s : s + v), 0);

  const periods = [...new Set(monthRange(from, to).map((m) => periodKey(m, periodicity)))];
  const rows = new Map<string, Record<string, number | string>>(
    periods.map((p) => [
      p,
      {
        label: p,
        ...Object.fromEntries([...keys, ...(hasOther ? [otherLabel] : [])].map((k) => [k, 0])),
      },
    ]),
  );
  for (const t of inRange) {
    const row = rows.get(periodKey(t.month, periodicity));
    if (!row || isHidden(t.categoryName)) continue;
    const key = keySet.has(t.categoryName) ? t.categoryName : otherLabel;
    row[key] = (row[key] as number) + scale(t.amount, t.month);
  }
  return {
    keys: hasOther ? [...keys, otherLabel] : keys,
    rows: [...rows.values()],
    ranking: ranked.map(([name, value]) => ({
      name,
      value,
      share: total > 0 && !isHidden(name) ? value / total : 0,
      hidden: isHidden(name),
    })),
    total,
  };
};
