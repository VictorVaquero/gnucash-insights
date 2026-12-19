import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import { categoryStack } from "@/common/analytics";
import { outlierDomain } from "@/common/chartDomain";
import { formatCurrency, formatNumber } from "@/common/utils";
import { SimpleTooltip } from "@/components/charts/SimpleTooltip";
import { useExpenseTx } from "@/hooks/useExpenseTx";
import { useLocale } from "@/hooks/useLocale";
import { cn } from "@/lib/utils";

import { useSummaryPageContext } from "../-summaryPageContext";
import { useDeflator } from "../-useDeflator";

const axisTick = { fontSize: 10, fill: "currentColor" };
const TOP = 6;
/** Six distinguishable hues for the biggest categories; everything else is neutral grey. */
const COLORS = [
  "var(--color-blue-500)",
  "var(--color-amber-500)",
  "var(--color-emerald-500)",
  "var(--color-violet-500)",
  "var(--color-rose-500)",
  "var(--color-cyan-600)",
];
const OTHER_COLOR = "var(--color-slate-400)";

/**
 * Spending by category over the selected range. The chart stacks the six biggest categories
 * (one colour each) with the rest in grey so it stays legible; the ranking next to it lists
 * every category with its share, so nothing is hidden.
 */
export const CategorySpendPlot = () => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { dateRange, chartPeriodicity } = useSummaryPageContext();
  const { deflate } = useDeflator();
  const { data: txs } = useExpenseTx();
  const otherLabel = t("summary.plots.others");
  const { hidden, toggle } = useHiddenSeries();

  const stack = useMemo(
    () =>
      categoryStack(
        txs,
        dateRange.from.toFormat("yyyy-MM"),
        dateRange.to.toFormat("yyyy-MM"),
        chartPeriodicity,
        TOP,
        otherLabel,
        (v, month) => deflate(v, `${month}-01`),
        hidden,
      ),
    [txs, dateRange, chartPeriodicity, otherLabel, deflate, hidden],
  );
  const colorOf = (name: string) => {
    const i = stack.keys.indexOf(name);
    return i >= 0 && i < TOP && name !== otherLabel ? COLORS[i] : OTHER_COLOR;
  };
  const money = (v: number) => formatCurrency(v, locale, { digits: 0 });
  const max = stack.ranking.find((r) => !r.hidden)?.value ?? 1;

  if (stack.ranking.length === 0)
    return <p className="text-sm text-muted-foreground">{t("summary.plots.noExpenses")}</p>;

  return (
    <div className="flex h-full flex-col gap-4 xl:flex-row" data-testid="category-spend">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="h-64 md:h-auto md:min-h-0 md:flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stack.rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.1} />
              <XAxis dataKey="label" tick={axisTick} tickLine={false} minTickGap={24} />
              <YAxis
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                width={52}
                tickFormatter={(v: number) =>
                  formatCurrency(v, locale, { compact: true, digits: 1 })
                }
                domain={outlierDomain(
                  stack.rows.map((row) =>
                    stack.keys.reduce((sum, key) => sum + Number(row[key] ?? 0), 0),
                  ),
                )}
                allowDataOverflow
              />
              <Tooltip
                cursor={{ fill: "currentColor", fillOpacity: 0.06 }}
                content={(p) => <SimpleTooltip {...p} format={money} total />}
              />
              {stack.keys.map((k) => (
                <Bar key={k} dataKey={k} stackId="a" fill={colorOf(k)} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ToggleLegend
          items={stack.keys.map((k) => ({ key: k, label: k, color: colorOf(k) }))}
          hidden={hidden}
          onToggle={toggle}
        />
      </div>
      <ul
        tabIndex={0}
        className="max-h-64 w-full shrink-0 overflow-y-auto md:max-h-24 xl:max-h-none xl:w-56"
        aria-label={t("summary.plots.ranking")}
      >
        {stack.ranking.map((r) => (
          <li key={r.name} className="text-xs">
            <button
              type="button"
              aria-pressed={!r.hidden}
              title={t("charts.toggle")}
              // A category folded into "others" cannot come back on its own while those are off.
              disabled={!hidden.has(r.name) && r.hidden}
              onClick={() => toggle(r.name)}
              className={cn(
                "w-full rounded py-1 text-left enabled:cursor-pointer enabled:hover:bg-accent",
                r.hidden && "text-muted-foreground line-through",
              )}
            >
              <span className="flex justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: r.hidden ? "transparent" : colorOf(r.name) }}
                  />
                  <span className="truncate">{r.name}</span>
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {formatCurrency(r.value, locale, { compact: true, digits: 0 })}
                  {!r.hidden && ` · ${formatNumber(r.share * 100, locale, { digits: 0 })}%`}
                </span>
              </span>
              <span className="mt-0.5 block h-1 rounded bg-muted">
                <span
                  className="block h-full rounded"
                  style={{
                    width: r.hidden ? 0 : `${(r.value / max) * 100}%`,
                    backgroundColor: colorOf(r.name),
                  }}
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
