import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import { BarLoader } from "@/components/ui/BarLoader";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";

import { outlierDomain } from "@/common/chartDomain";
import { formatCurrency, twStyles, useIsNarrowViewport } from "@/common/utils.ts";
import { ChartKeyValue } from "@/components/charts/ChartKeyValue";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { renderTouchDot } from "@/components/charts/TouchDot";
import { useAuth } from "@/contexts/useAuthContext";
import { transactsSumOptions } from "@/db/queries/summary";
import { getConfig } from "@/db/utils";
import { useBook, useDB } from "@/hooks/useDB";
import { useChartScrubber } from "@/hooks/useChartScrubber";
import { buildIncomeExpenses } from "@/common/incomeExpenses";
import { useTaxByPeriod } from "@/hooks/useTaxes";
import { TooltipTable } from "@/components/charts/TooltipTable";
import { useLocale } from "@/hooks/useLocale";
import { useQuery } from "@tanstack/react-query";
import { useSummaryPageContext } from "../-summaryPageContext";
import { useDeflator } from "../-useDeflator";

type colorType = "g" | "r";
export interface PlotData {
  date: string;
  dateLabel: string;
  expenses: number;
  income: number;
  net: number;
}
interface ChartRow extends PlotData {
  netAbs: number;
}

const colorCodes: Record<colorType, string> = {
  g: twStyles.getPropertyValue("--color-emerald-500"),
  r: twStyles.getPropertyValue("--color-red-500"),
};

const marginDesktop = { top: 20, right: 20, bottom: 0, left: 44 };
const marginMobile = { top: 10, right: 10, bottom: 0, left: 32 };
const getColor = (d: colorType) => colorCodes[d];
const activeDotGreen = renderTouchDot(getColor("g"), 4);
const activeDotRed = renderTouchDot(getColor("r"), 4);
const axisTickStyle = { fontSize: 10, fill: "currentColor" };
const greenStyle = { color: getColor("g") };
const redStyle = { color: getColor("r") };
const netStyle = (positive: boolean) => (positive ? greenStyle : redStyle);

const ChartTooltipContent = ({
  payload,
  hidden,
}: Pick<TooltipContentProps<number, string>, "payload"> & { hidden: ReadonlySet<string> }) => {
  const d = payload[0].payload as ChartRow;
  const { locale } = useLocale();
  const { t } = useTranslation();
  const money = (value: number) => formatCurrency(value, locale, { digits: 0 });
  return (
    <TooltipTable
      title={d.dateLabel}
      rows={[
        {
          key: "income",
          name: t("summary.plots.income"),
          value: money(d.income),
          color: greenStyle.color,
        },
        {
          key: "expenses",
          name: t("summary.plots.expenses"),
          value: money(d.expenses),
          color: redStyle.color,
        },
        {
          key: "net",
          name: t("summary.plots.net"),
          value: money(d.net),
          color: netStyle(d.net > 0).color,
        },
      ].filter((row) => !hidden.has(row.key))}
    />
  );
};

const DrawMonthlyIncomeExpensesPlot = ({ data }: { data: PlotData[] }) => {
  const isNarrowViewport = useIsNarrowViewport();
  const margin = isNarrowViewport ? marginMobile : marginDesktop;
  const { locale } = useLocale();
  const { t } = useTranslation();

  const chartData: ChartRow[] = useMemo(
    () => data.map((d) => ({ ...d, netAbs: Math.abs(d.net) })),
    [data],
  );

  const latest = chartData[chartData.length - 1];
  const { hidden, toggle } = useHiddenSeries();

  const containerRef = useRef<HTMLDivElement>(null);
  const { activeIndex } = useChartScrubber(containerRef, {
    length: chartData.length,
    margin: { left: margin.left, right: margin.right },
  });
  const scrubbedPoint = activeIndex != null ? chartData[activeIndex] : undefined;

  const yTickFormatter = useMemo(
    () => (value: number) => formatCurrency(value, locale, { compact: true }),
    [locale],
  );

  return (
    <div className="flex h-full w-full flex-col">
      <div ref={containerRef} className="relative min-h-0 w-full flex-1 touch-none">
        {latest && (
          <ChartKeyValue
            label={t("summary.plots.netWithDate", { date: latest.dateLabel })}
            value={
              <span style={netStyle(latest.net > 0)}>
                {formatCurrency(latest.net, locale, { compact: true })}
              </span>
            }
          />
        )}
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={margin}>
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
              domain={outlierDomain(
                chartData.flatMap((d) => [
                  hidden.has("income") ? 0 : d.income,
                  hidden.has("expenses") ? 0 : d.expenses,
                ]),
              )}
              allowDataOverflow
            />
            <RechartsTooltip
              content={(props: TooltipContentProps<number, string>) => (
                <ChartTooltip {...props}>
                  {({ payload }) => <ChartTooltipContent payload={payload} hidden={hidden} />}
                </ChartTooltip>
              )}
            />
            <Bar
              dataKey="netAbs"
              hide={hidden.has("net")}
              fillOpacity={0.4}
              isAnimationActive={false}
            >
              {chartData.map((d) => (
                <Cell key={"net" + d.date} fill={getColor(d.net > 0 ? "g" : "r")} />
              ))}
            </Bar>
            <Line
              type="linear"
              dataKey="expenses"
              hide={hidden.has("expenses")}
              stroke={getColor("r")}
              strokeWidth={1.5}
              dot={false}
              activeDot={activeDotRed}
              isAnimationActive={false}
            />
            <Line
              type="linear"
              dataKey="income"
              hide={hidden.has("income")}
              stroke={getColor("g")}
              strokeWidth={1.5}
              dot={false}
              activeDot={activeDotGreen}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ToggleLegend
        items={[
          { key: "income", label: t("summary.plots.income"), color: getColor("g") },
          { key: "expenses", label: t("summary.plots.expenses"), color: getColor("r") },
          { key: "net", label: t("summary.plots.net"), color: "var(--color-muted-foreground)" },
        ]}
        hidden={hidden}
        onToggle={toggle}
      />
    </div>
  );
};

export const IncomeExpensesPlot = () => {
  const { user } = useAuth();
  const { db } = useDB();
  const { bookId } = useBook();
  const { dateRange, hideAccounts, chartPeriodicity: charMode } = useSummaryPageContext();
  const { deflate } = useDeflator();
  const dbconf = getConfig(user);
  // Income is booked gross with its taxes as an expense (possibly in a root of their own).
  const { taxes, spending: expenses } = useTaxByPeriod(charMode, hideAccounts);
  const { data: income } = useQuery(
    transactsSumOptions({
      db,
      bookId,
      accountIds: [dbconf.income],
      periodicity: charMode,
      hideAccounts,
    }),
  );

  const [showTaxes, setShowTaxes] = useState(false);
  const { t } = useTranslation();

  const data = useMemo(() => {
    if (income && expenses && taxes) {
      return buildIncomeExpenses(income, expenses, taxes, showTaxes, deflate)
        .filter((d) => d.date >= (dateRange.from.toISODate() ?? ""))
        .filter((d) => d.date <= (dateRange.to.toISODate() ?? ""));
    }
  }, [income, expenses, taxes, showTaxes, dateRange, deflate]);

  if (!data || !dateRange)
    return (
      <div className="w-full h-full flex flex-row items-center justify-center">
        <BarLoader />
      </div>
    );

  return (
    <div className="relative w-full h-64 md:h-full flex flex-col">
      <div className="flex justify-end">
        <button
          type="button"
          aria-pressed={showTaxes}
          onClick={() => setShowTaxes((v) => !v)}
          title={t("summary.plots.taxesToggleHint")}
          className="text-xs rounded max-md:bg-secondary md:border md:border-border px-2 py-0.5 text-muted-foreground hover:bg-accent"
        >
          {showTaxes ? t("summary.plots.withTaxes") : t("summary.plots.withoutTaxes")}
        </button>
      </div>
      <div className="flex-1 min-h-0">
        <DrawMonthlyIncomeExpensesPlot data={data} />
      </div>
    </div>
  );
};
