import { DateTime } from "luxon";
import { useMemo, useRef } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";
import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import { BarLoader } from "@/components/ui/BarLoader";

import { formatCurrency, useIsNarrowViewport } from "@/common/utils.ts";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { useAuth } from "@/contexts/useAuthContext";
import { travelExpensesDetailedYearMonthOptions } from "@/db/queries/travel";
import { useBook, useDB, useDomain } from "@/hooks/useDB";
import { useChartScrubber } from "@/hooks/useChartScrubber";
import { TooltipTable } from "@/components/charts/TooltipTable";
import { useLocale } from "@/hooks/useLocale";
import { useQuery } from "@tanstack/react-query";
import { getColor } from "./utils";

interface Data {
  name: string;
  date: string;
  value: number;
}
interface ChartRow {
  date: string;
  dateLabel: string;
  [name: string]: string | number;
}

const marginDesktop = { top: 20, right: 20, bottom: 0, left: 44 };
const marginMobile = { top: 10, right: 10, bottom: 0, left: 32 };
const axisTickStyle = { fontSize: 10, fill: "currentColor" };
const xf = (d: Data) => DateTime.fromISO(d.date);
const gf = (d: Data) => d.name;

const ChartTooltipContent = ({
  payload,
  label,
}: Pick<TooltipContentProps<number, string>, "payload" | "label">) => {
  const { locale } = useLocale();
  const money = (value: number) => formatCurrency(value, locale, { digits: 0 });
  const entries = payload
    .filter((entry) => Math.abs(entry.value as number) >= 0.5)
    .sort((a, b) => (b.value as number) - (a.value as number));
  return (
    <TooltipTable
      title={label}
      rows={entries.map((entry) => ({
        key: String(entry.dataKey),
        name: String(entry.dataKey),
        value: money(entry.value as number),
        color: entry.color,
      }))}
      total={money(entries.reduce((acc, entry) => acc + (entry.value as number), 0))}
    />
  );
};

const renderTooltipContent = (props: TooltipContentProps<number, string>) => (
  <ChartTooltip {...props}>
    {({ payload, label }) => <ChartTooltipContent payload={payload} label={label} />}
  </ChartTooltip>
);

const DrawTravelExpensesPlot = (props: { data: Data[] }) => {
  const isNarrowViewport = useIsNarrowViewport();
  const { locale } = useLocale();
  const margin = isNarrowViewport ? marginMobile : marginDesktop;

  const names = useMemo(() => Array.from(new Set(props.data.map(gf))), [props.data]);
  const { hidden, toggle } = useHiddenSeries();

  const chartData: ChartRow[] = useMemo(() => {
    const byDate = new Map<string, ChartRow>();
    for (const d of props.data) {
      const row = byDate.get(d.date) ?? {
        date: d.date,
        dateLabel: xf(d).setLocale(locale).toFormat("LLL yy"),
      };
      row[d.name] = d.value;
      byDate.set(d.date, row);
    }
    return Array.from(byDate.values()).sort((a, b) => (a.date > b.date ? 1 : -1));
  }, [props.data, locale]);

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
    <div className="flex w-full flex-col md:h-full">
      <div
        ref={containerRef}
        className="relative h-64 w-full touch-none md:h-auto md:min-h-0 md:flex-1"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={margin}>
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
            />
            <RechartsTooltip content={renderTooltipContent} />
            {names.map((name) => (
              <Bar
                key={name}
                dataKey={name}
                hide={hidden.has(name)}
                stackId="travel"
                fill={getColor(name)}
                fillOpacity={0.4}
                stroke={getColor(name)}
                strokeWidth={1.5}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ToggleLegend
        items={names.map((name) => ({ key: name, label: name, color: getColor(name) }))}
        hidden={hidden}
        onToggle={toggle}
      />
    </div>
  );
};

export const TravelExpensesDetailedPlot = () => {
  const { user } = useAuth();
  const { db } = useDB();
  const { bookId } = useBook();
  const { from, to } = useDomain();

  const { data, isSuccess } = useQuery(
    travelExpensesDetailedYearMonthOptions({ db, user, bookId }),
  );

  if (!isSuccess || from == null || to == null)
    return (
      <div className="w-full h-full flex flex-row items-center justify-center">
        <BarLoader />
      </div>
    );

  return <DrawTravelExpensesPlot data={data} />;
};
