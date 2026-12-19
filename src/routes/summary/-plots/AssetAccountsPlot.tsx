import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import { BarLoader } from "@/components/ui/BarLoader";
import { DateTime } from "luxon";
import { useCallback, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";

import { carryBalancesForward } from "@/common/balances";
import { getRandomColor } from "@/common/getColors";
import { formatCurrency, useIsNarrowViewport } from "@/common/utils.ts";
import { ChartKeyValue } from "@/components/charts/ChartKeyValue";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { renderTouchDot } from "@/components/charts/TouchDot";
import { useAuth } from "@/contexts/useAuthContext";
import { accountsOptions } from "@/db/queries/global";
import { transactByAccountOptions } from "@/db/queries/summary";
import { getConfig } from "@/db/utils";
import { useBook, useDB } from "@/hooks/useDB";
import { useChartScrubber } from "@/hooks/useChartScrubber";
import { TooltipTable } from "@/components/charts/TooltipTable";
import { useMarketGain } from "@/hooks/useMarketGain";
import { useLocale } from "@/hooks/useLocale";
import { useQuery } from "@tanstack/react-query";
import { useSummaryPageContext } from "../-summaryPageContext";
import { useDeflator } from "../-useDeflator";

interface Data {
  date: string;
  dateLabel: string;
  accountId: string;
  accountName: string;
  value: number;
}
interface Account {
  id: string;
  name: string;
}
interface ChartRow {
  date: string;
  dateLabel: string;
  [accountId: string]: string | number;
}

const marginDesktop = { top: 20, right: 20, bottom: 0, left: 44 };
const marginMobile = { top: 10, right: 10, bottom: 0, left: 32 };
const axisTickStyle = { fontSize: 10, fill: "currentColor" };

const ChartTooltipContent = ({
  payload,
  label,
  accounts,
}: Pick<TooltipContentProps<number, string>, "payload" | "label"> & { accounts: Account[] }) => {
  const { locale } = useLocale();
  // Whole euros, never compact, so every amount reads on the same scale.
  const money = (value: number) => formatCurrency(value, locale, { digits: 0 });
  const entries = payload
    .filter((entry) => Math.abs(entry.value as number) >= 0.5)
    .sort((a, b) => (b.value as number) - (a.value as number));
  return (
    <TooltipTable
      title={label}
      rows={entries.map((entry) => ({
        key: String(entry.dataKey),
        name: accounts.find((a) => a.id === entry.dataKey)?.name,
        value: money(entry.value as number),
        color: entry.color,
      }))}
      total={money(entries.reduce((acc, entry) => acc + (entry.value as number), 0))}
    />
  );
};

const DrawMonthlyAccountsPlot = ({ data, accounts }: { data: Data[]; accounts: Account[] }) => {
  const isNarrowViewport = useIsNarrowViewport();
  const margin = isNarrowViewport ? marginMobile : marginDesktop;
  const { locale } = useLocale();
  const { t } = useTranslation();

  const yTickFormatter = useMemo(
    () => (value: number) => formatCurrency(value, locale, { compact: true }),
    [locale],
  );

  // `accounts` is component-local (fetched data), so this render-prop wrapper can't be
  // hoisted to module scope the way the reference plots' `renderTooltipContent` was.
  const renderTooltipContent = useCallback(
    (props: TooltipContentProps<number, string>) => (
      <ChartTooltip {...props}>
        {({ payload, label }) => (
          <ChartTooltipContent payload={payload} label={label} accounts={accounts} />
        )}
      </ChartTooltip>
    ),
    [accounts],
  );

  const chartData = useMemo(() => {
    const byDate = new Map<string, ChartRow>();
    for (const d of data) {
      const row = byDate.get(d.date) ?? { date: d.date, dateLabel: d.dateLabel };
      row[d.accountId] = d.value;
      byDate.set(d.date, row);
    }
    return Array.from(byDate.values()).sort(
      (a, b) => DateTime.fromISO(a.date).toMillis() - DateTime.fromISO(b.date).toMillis(),
    );
  }, [data]);

  const { hidden, toggle } = useHiddenSeries();
  // Accounts that never held anything in this range have no line, so no legend entry either.
  const listed = accounts.filter((a) => data.some((d) => d.accountId === a.id && d.value !== 0));

  const latestTotal = useMemo(() => {
    const latest = chartData[chartData.length - 1];
    if (!latest) return 0;
    return accounts.reduce((acc, a) => acc + (hidden.has(a.id) ? 0 : Number(latest[a.id]) || 0), 0);
  }, [chartData, accounts, hidden]);

  const containerRef = useRef<HTMLDivElement>(null);
  const { activeIndex } = useChartScrubber(containerRef, {
    length: chartData.length,
    margin: { left: margin.left, right: margin.right },
  });
  const scrubbedPoint = activeIndex != null ? chartData[activeIndex] : undefined;

  const activeDots = useMemo(
    () => new Map(accounts.map((s) => [s.id, renderTouchDot(getRandomColor(s.id), 4)])),
    [accounts],
  );

  return (
    <div className="flex w-full flex-col md:h-full">
      <div
        ref={containerRef}
        className="relative h-64 w-full touch-none md:h-auto md:min-h-0 md:flex-1"
      >
        <ChartKeyValue
          label={t("summary.plots.latestTotal")}
          value={formatCurrency(latestTotal, locale, { compact: true })}
        />
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={margin}>
            <CartesianGrid strokeOpacity={0.1} vertical={false} />
            {scrubbedPoint && (
              <ReferenceLine
                x={scrubbedPoint.dateLabel}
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
            {accounts.map((s) => (
              <Line
                key={s.id}
                type="linear"
                dataKey={s.id}
                hide={hidden.has(s.id)}
                name={s.name}
                stroke={getRandomColor(s.id)}
                strokeWidth={1.5}
                dot={false}
                activeDot={activeDots.get(s.id)}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ToggleLegend
        items={listed.map((a) => ({ key: a.id, label: a.name, color: getRandomColor(a.id) }))}
        hidden={hidden}
        onToggle={toggle}
      />
    </div>
  );
};

export const AssetAccountsPlot = () => {
  const { user } = useAuth();
  const { db } = useDB();
  const { bookId } = useBook();
  const { dateRange, chartPeriodicity } = useSummaryPageContext();
  const { deflate } = useDeflator();
  const dbconfig = getConfig(user);
  const { gainOf } = useMarketGain();

  const { data: rawData } = useQuery(
    transactByAccountOptions({
      db,
      bookId,
      accountIds: [dbconfig.assets],
      periodicity: chartPeriodicity,
      accumulate: true,
    }),
  );

  const { data: accounts } = useQuery(
    accountsOptions({ db, bookId, accountIds: [dbconfig.assets] }),
  );

  const data = useMemo(() => {
    if (rawData) {
      return carryBalancesForward(rawData)
        .filter((d) => d.date >= (dateRange.from.toISODate() ?? ""))
        .filter((d) => d.date <= (dateRange.to.toISODate() ?? ""))
        .map((d) => ({
          ...d,
          value: deflate(d.value + gainOf(d.accountId, d.date, chartPeriodicity), d.date),
        }));
    }
  }, [rawData, dateRange, deflate, gainOf, chartPeriodicity]);

  if (!data || !accounts || !dateRange)
    return (
      <div className="w-full h-full flex flex-row items-center justify-center">
        <BarLoader />
      </div>
    );

  return <DrawMonthlyAccountsPlot data={data} accounts={accounts} />;
};
