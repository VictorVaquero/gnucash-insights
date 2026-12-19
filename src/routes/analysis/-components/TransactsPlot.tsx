import { DateTime } from "luxon";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  Line,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";

import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import { groupBy, netTransactionValue, sum } from "@/common/aggregate";
import { formatCurrency, twStyles, useIsNarrowViewport } from "@/common/utils.ts";
import { ChartKeyValue } from "@/components/charts/ChartKeyValue";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { useChartScrubber } from "@/hooks/useChartScrubber";
import { cn } from "@/lib/utils";
import { TooltipTable } from "@/components/charts/TooltipTable";
import { useLocale } from "@/hooks/useLocale";
import { FinePeriodicity } from "@/types/domain";
import { FullTransaction } from "..";

interface ChartRow {
  dateLabel: string;
  // Both series are always non-negative -- income and expense bars both rise from the zero
  // baseline (color alone tells them apart), rather than expense dipping below it.
  income: number;
  expense: number;
  net: number;
  /** Same period one year earlier (only when comparing and that period has data). */
  prevIncome?: number;
  prevExpense?: number;
}

const green = twStyles.getPropertyValue("--color-green-500");
const red = twStyles.getPropertyValue("--color-red-500");

const PERIOD_FORMATS: Record<FinePeriodicity, string> = {
  daily: "yyyy-LL-dd",
  weekly: "kkkk-'W'WW",
  monthly: "yyyy-LL",
  quarterly: "yyyy-qq",
  yearly: "yyyy",
};

const UNIT = {
  daily: "day",
  weekly: "week",
  monthly: "month",
  quarterly: "quarter",
  yearly: "year",
} as const;

/** The first and last day covered by a chart label such as `2024-03`, `2024-02` (quarter) or `2024-W09`. */
export const periodRange = (
  label: string,
  periodicity: FinePeriodicity,
): { from: DateTime; to: DateTime } | null => {
  const start =
    periodicity === "quarterly"
      ? DateTime.fromObject({
          year: Number(label.slice(0, 4)),
          month: (Number(label.slice(5)) - 1) * 3 + 1,
        })
      : DateTime.fromFormat(label, PERIOD_FORMATS[periodicity]);
  if (!start.isValid) return null;
  return {
    from: start.startOf(UNIT[periodicity]),
    to: start.endOf(UNIT[periodicity]).startOf("day"),
  };
};

const marginDesktop = { top: 28, right: 20, bottom: 0, left: 50 };
const marginMobile = { top: 24, right: 10, bottom: 0, left: 36 };
const axisTickStyle = { fontSize: 10, fill: "currentColor" };
const greenStyle = { color: green };
const redStyle = { color: red };
const netStyle = (positive: boolean) => (positive ? greenStyle : redStyle);
const barRadius: [number, number, number, number] = [4, 4, 0, 0];

const ChartTooltipContent = ({ payload }: Pick<TooltipContentProps<number, string>, "payload">) => {
  const d = payload[0].payload as ChartRow;
  const { locale } = useLocale();
  const { t } = useTranslation();
  const money = (value: number) => formatCurrency(value, locale, { digits: 0 });
  const prevYear = t("analysis.chart.prevYear");
  return (
    <TooltipTable
      title={d.dateLabel}
      rows={[
        {
          key: "income",
          name: t("analysis.chart.income"),
          value: money(d.income),
          color: greenStyle.color,
        },
        {
          key: "expense",
          name: t("analysis.chart.expense"),
          value: money(d.expense),
          color: redStyle.color,
        },
        {
          key: "net",
          name: t("analysis.kpi.total"),
          value: money(d.net),
          color: netStyle(d.net >= 0).color,
        },
        ...(d.prevIncome === undefined
          ? []
          : [
              {
                key: "prevIncome",
                name: `${t("analysis.chart.income")} (${prevYear})`,
                value: money(d.prevIncome),
              },
              {
                key: "prevExpense",
                name: `${t("analysis.chart.expense")} (${prevYear})`,
                value: money(d.prevExpense ?? 0),
              },
            ]),
      ]}
    />
  );
};

const renderTooltipContent = (props: TooltipContentProps<number, string>) => (
  <ChartTooltip {...props}>
    {({ payload }) => <ChartTooltipContent payload={payload} />}
  </ChartTooltip>
);

export const TransactsPlot = ({
  data,
  periodicity,
  onPeriodSelect,
  compare = false,
  visibleFrom,
}: {
  data: FullTransaction[];
  periodicity: FinePeriodicity;
  /** Called with the period's date range when a bar is clicked. */
  onPeriodSelect?: (range: { from: DateTime; to: DateTime }) => void;
  /** Overlay the same period of the previous year as dashed lines. */
  compare?: boolean;
  /** Draw only the periods from this day on; earlier data still feeds the comparison. */
  visibleFrom?: DateTime;
}) => {
  const isNarrowViewport = useIsNarrowViewport();
  const { locale } = useLocale();
  const margin = isNarrowViewport ? marginMobile : marginDesktop;
  const format = PERIOD_FORMATS[periodicity];
  const { t } = useTranslation();
  const { hidden, toggle } = useHiddenSeries();

  const chartData: ChartRow[] = useMemo(() => {
    const grouped = groupBy(data, (d) => d.datePosted.toFormat(format));
    return Array.from(grouped, ([date, items]) => {
      const income = sum(
        items.filter((d) => d.accountType === "INCOME"),
        netTransactionValue,
      );
      const expense = -sum(
        items.filter((d) => d.accountType === "EXPENSE"),
        netTransactionValue,
      );
      return { dateLabel: date, income, expense, net: income - expense };
    }).sort((a, b) => (a.dateLabel > b.dateLabel ? 1 : -1));
  }, [data, format]);
  const comparedRows: ChartRow[] = useMemo(() => {
    if (!compare) return chartData;
    const byLabel = new Map(chartData.map((r) => [r.dateLabel, r]));
    return chartData.map((r) => {
      const start = periodRange(r.dateLabel, periodicity)?.from;
      const prev = start && byLabel.get(start.minus({ years: 1 }).toFormat(format));
      return prev ? { ...r, prevIncome: prev.income, prevExpense: prev.expense } : r;
    });
  }, [chartData, compare, periodicity, format]);

  const rows = useMemo(
    () =>
      visibleFrom
        ? comparedRows.filter((r) => {
            const end = periodRange(r.dateLabel, periodicity)?.to;
            return !end || end >= visibleFrom;
          })
        : comparedRows,
    [comparedRows, visibleFrom, periodicity],
  );

  const latest = rows[rows.length - 1];

  const containerRef = useRef<HTMLDivElement>(null);
  const { activeIndex } = useChartScrubber(containerRef, {
    length: rows.length,
    margin: { left: margin.left, right: margin.right },
  });
  const scrubbedPoint = activeIndex != null ? rows[activeIndex] : undefined;

  // A mouse click selects the period under the pointer; a drag (scrubbing) or a touch tap
  // (which pins the tooltip instead) must not. The scrubber captures the pointer, so the click
  // lands on the container rather than on the chart and the bar is found from the x position,
  // the same way the scrubber does it. Native listeners keep this out of React's render path.
  const selection = useRef({ rows, margin, periodicity, onPeriodSelect });
  useEffect(() => {
    selection.current = { rows, margin, periodicity, onPeriodSelect };
  });
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    let pressedAt: number | null = null;
    const onDown = (e: PointerEvent) => {
      pressedAt = e.pointerType === "mouse" ? e.clientX : null;
    };
    const onClick = (e: globalThis.MouseEvent) => {
      const { rows: shown, margin: m, periodicity: p, onPeriodSelect: select } = selection.current;
      if (
        !select ||
        shown.length === 0 ||
        pressedAt === null ||
        Math.abs(e.clientX - pressedAt) > 5
      )
        return;
      const rect = node.getBoundingClientRect();
      const fraction =
        (e.clientX - rect.left - m.left) / Math.max(rect.width - m.left - m.right, 1);
      const index =
        shown.length <= 1 ? 0 : Math.round(Math.min(Math.max(fraction, 0), 1) * (shown.length - 1));
      const range = periodRange(shown[index].dateLabel, p);
      if (range) select(range);
    };
    node.addEventListener("pointerdown", onDown);
    node.addEventListener("click", onClick);
    return () => {
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("click", onClick);
    };
  }, []);

  const yTickFormatter = useMemo(
    () => (value: number) => formatCurrency(value, locale, { compact: true }),
    [locale],
  );

  return (
    <div className="flex w-full flex-col md:h-full">
      {/* Outside the chart box, which captures the pointer for scrubbing. */}
      <ToggleLegend
        className="justify-start"
        items={[
          { key: "income", label: t("analysis.chart.income"), color: green },
          { key: "expense", label: t("analysis.chart.expense"), color: red },
        ]}
        hidden={hidden}
        onToggle={toggle}
      />
      <div
        ref={containerRef}
        className={cn(
          "relative w-full h-64 md:h-auto md:min-h-0 md:flex-1 touch-none",
          onPeriodSelect && "cursor-pointer",
        )}
      >
        {latest && (
          <ChartKeyValue
            label={latest.dateLabel}
            value={
              <span style={netStyle(latest.net >= 0)}>
                {formatCurrency(latest.net, locale, { compact: true })}
              </span>
            }
          />
        )}
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={margin}>
            <CartesianGrid strokeOpacity={0.1} vertical={false} />
            {scrubbedPoint && (
              <ReferenceLine
                x={scrubbedPoint.dateLabel}
                position="middle"
                stroke="var(--color-border)"
                strokeDasharray="3 3"
                ifOverflow="extendDomain"
              />
            )}
            <ReferenceLine y={0} stroke="var(--color-border)" />
            <XAxis
              dataKey="dateLabel"
              tick={axisTickStyle}
              className="text-gray-500"
              tickLine={false}
            />
            <YAxis
              tick={axisTickStyle}
              className="text-gray-500"
              tickLine={false}
              tickFormatter={yTickFormatter}
              width={margin.left}
            />
            <RechartsTooltip content={renderTooltipContent} />
            <Bar
              dataKey="income"
              hide={hidden.has("income")}
              fill={green}
              radius={barRadius}
              maxBarSize={24}
              isAnimationActive={false}
            />
            <Bar
              dataKey="expense"
              hide={hidden.has("expense")}
              fill={red}
              radius={barRadius}
              maxBarSize={24}
              isAnimationActive={false}
            />
            {compare && (
              <Line
                dataKey="prevIncome"
                hide={hidden.has("income")}
                stroke={green}
                strokeDasharray="4 3"
                strokeWidth={1.5}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            )}
            {compare && (
              <Line
                dataKey="prevExpense"
                hide={hidden.has("expense")}
                stroke={red}
                strokeDasharray="4 3"
                strokeWidth={1.5}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
