import { DateTime } from "luxon";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import {
  billKey,
  type ExpenseTx,
  type RecurringItem,
  type StackPeriodicity,
} from "@/common/analytics";
import { periodOf, periodsBetween } from "@/common/periods";
import { formatCurrency, formatNumber } from "@/common/utils";
import { SimpleTooltip } from "@/components/charts/SimpleTooltip";
import { KpiCard } from "@/components/KpiCard";
import { ScrollRegion } from "@/components/ScrollRegion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/hooks/useLocale";

import { usePeriodLabel } from "./usePeriodLabel";

const axisTick = { fontSize: 10, fill: "currentColor" };
const COLORS = [
  "var(--color-blue-500)",
  "var(--color-amber-500)",
  "var(--color-emerald-500)",
  "var(--color-violet-500)",
  "var(--color-rose-500)",
];
const OTHER_COLOR = "var(--color-slate-400)";
const BARS: Record<StackPeriodicity, number> = { monthly: 12, quarterly: 8, yearly: 5 };

/**
 * The bills: what they took in the selected period, how that has moved, and for each one how
 * often it comes, what it costs a year and when it is due again.
 */
export const RecurringPanel = (props: {
  txs: ExpenseTx[];
  recurring: RecurringItem[];
  months: string[];
  periodicity: StackPeriodicity;
}) => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const label = usePeriodLabel();
  const money = (v: number) => formatCurrency(v, locale, { digits: 0 });
  const monthLabel = (month: string) =>
    DateTime.fromISO(`${month}-01`).setLocale(locale).toFormat("LLL yy");

  const { txs, recurring, months, periodicity } = props;
  const end = months[months.length - 1];
  const { hidden, toggle } = useHiddenSeries();

  const data = useMemo(() => {
    const inPeriod = new Set(months);
    const paid = new Map<string, number>();
    let periodTotal = 0;
    const billKeys = new Set(recurring.map((r) => r.key));
    for (const tx of txs) {
      if (!inPeriod.has(tx.month)) continue;
      periodTotal += tx.amount;
      const key = billKey(tx, billKeys);
      paid.set(key, (paid.get(key) ?? 0) + tx.amount);
    }
    // Stopped bills stay listed only while the period still shows a charge for them.
    const items = recurring.filter((r) => r.active || paid.has(r.key));
    const paidTotal = items.reduce((s, r) => s + (paid.get(r.key) ?? 0), 0);
    return { paid, items, paidTotal, periodTotal };
  }, [txs, recurring, months]);

  // The biggest bills get a colour each, the same whatever the period; the rest are grouped.
  const chart = useMemo(() => {
    const top = data.items.slice(0, COLORS.length);
    const nameOf = new Map(top.map((r) => [r.key, r.description]));
    const keys = new Set(data.items.map((r) => r.key));
    const other = t("summary.plots.others");
    const first = txs.reduce((a, tx) => (tx.month < a ? tx.month : a), end);
    const periods = periodsBetween(first, end, periodicity).slice(-BARS[periodicity]);
    const rows = new Map(periods.map((p) => [p, new Map<string, number>()]));
    for (const tx of txs) {
      const key = billKey(tx, keys);
      const row = tx.month <= end ? rows.get(periodOf(tx.month, periodicity)) : undefined;
      if (!row || !keys.has(key)) continue;
      const name = nameOf.get(key) ?? other;
      row.set(name, (row.get(name) ?? 0) + tx.amount);
    }
    const series = top.map((r, i) => ({ name: r.description, color: COLORS[i] }));
    if (data.items.length > top.length) series.push({ name: other, color: OTHER_COLOR });
    return {
      series,
      rows: periods.map((p) => ({ period: p, ...Object.fromEntries(rows.get(p) ?? []) })),
    };
  }, [txs, data.items, end, periodicity, t]);

  const annual = data.items.filter((r) => r.active).reduce((s, r) => s + r.annualCost, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("expenses.recurring.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {data.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("summary.recurring.empty")}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              <KpiCard name={t("expenses.recurring.paid")} value={money(data.paidTotal)} />
              <KpiCard
                name={t("expenses.recurring.share")}
                value={
                  data.periodTotal > 0
                    ? `${formatNumber((data.paidTotal / data.periodTotal) * 100, locale, { digits: 0 })}%`
                    : "—"
                }
              />
              <KpiCard name={t("expenses.recurring.monthly")} value={money(annual / 12)} />
              <KpiCard name={t("expenses.recurring.annual")} value={money(annual)} />
            </div>

            <div className="h-64" data-testid="recurring-chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.1} />
                  <XAxis
                    dataKey="period"
                    tick={axisTick}
                    tickLine={false}
                    minTickGap={16}
                    tickFormatter={(p: string) => label(p, true)}
                  />
                  <YAxis
                    tick={axisTick}
                    tickLine={false}
                    axisLine={false}
                    width={44}
                    tickFormatter={(v: number) =>
                      formatCurrency(v, locale, { compact: true, digits: 1 })
                    }
                  />
                  <Tooltip
                    cursor={{ fill: "currentColor", fillOpacity: 0.06 }}
                    content={(p) => <SimpleTooltip {...p} format={money} total />}
                  />
                  {chart.series.map((s) => (
                    <Bar
                      key={s.name}
                      dataKey={s.name}
                      hide={hidden.has(s.name)}
                      stackId="r"
                      fill={s.color}
                      stroke="var(--background)"
                      isAnimationActive={false}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ToggleLegend
              items={chart.series.map((s) => ({ key: s.name, label: s.name, color: s.color }))}
              hidden={hidden}
              onToggle={toggle}
            />

            <ScrollRegion label={t("expenses.recurring.table")}>
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="py-1 text-left font-normal">{t("expenses.recurring.name")}</th>
                    <th className="px-2 text-left font-normal">{t("expenses.recurring.every")}</th>
                    <th className="px-2 text-right font-normal">
                      {t("expenses.recurring.inPeriod")}
                    </th>
                    <th className="px-2 text-right font-normal">
                      {t("expenses.recurring.perMonth")}
                    </th>
                    <th className="px-2 text-right font-normal">
                      {t("expenses.recurring.perYear")}
                    </th>
                    <th className="text-right font-normal">{t("expenses.recurring.next")}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((r) => (
                    <tr key={r.key} className="border-b border-border/60 last:border-b-0">
                      <th scope="row" className="max-w-48 py-1.5 text-left font-medium">
                        <span className="block truncate">{r.description}</span>
                        <span className="block truncate text-xs font-normal text-muted-foreground">
                          {r.accountName === r.categoryName
                            ? r.categoryName
                            : `${r.categoryName} · ${r.accountName}`}
                        </span>
                      </th>
                      <td className="px-2">{t(`expenses.recurring.cadence.${r.cadence}`)}</td>
                      <td className="px-2 text-right tabular-nums">
                        {data.paid.has(r.key) ? money(data.paid.get(r.key) ?? 0) : "—"}
                      </td>
                      <td className="px-2 text-right tabular-nums">{money(r.annualCost / 12)}</td>
                      <td className="px-2 text-right tabular-nums">
                        {money(r.annualCost)}
                        {r.priceChangePct != null && (
                          <span
                            className="block text-xs text-muted-foreground"
                            title={t("expenses.recurring.priceChange")}
                          >
                            {r.priceChangePct > 0 ? "▲" : "▼"}
                            {formatNumber(Math.abs(r.priceChangePct), locale, { digits: 0 })}%
                          </span>
                        )}
                      </td>
                      <td className="text-right text-xs">
                        {r.active ? monthLabel(r.nextDue) : t("expenses.recurring.stopped")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          </>
        )}
      </CardContent>
    </Card>
  );
};
