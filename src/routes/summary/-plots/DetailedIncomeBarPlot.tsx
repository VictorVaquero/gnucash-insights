import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";

import { ToggleLegend } from "@/components/charts/ToggleLegend";
import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import { groupBy, rollup, sum } from "@/common/aggregate";
import { outlierDomain } from "@/common/chartDomain";
import { formatCurrency } from "@/common/utils";
import { BarChart } from "@/components/charts/BarPlot";
import { AvailableChartColors } from "@/components/charts/utils";
import { BarLoader } from "@/components/ui/BarLoader";
import { useAuth } from "@/contexts/useAuthContext";
import { AccountsData, accountsOptions } from "@/db/queries/global";
import { TransactData, transactByAccountOptions } from "@/db/queries/summary";
import { getConfig } from "@/db/utils";
import { useBook, useDB } from "@/hooks/useDB";
import { useTaxByPeriod } from "@/hooks/useTaxes";
import { useLocale } from "@/hooks/useLocale";
import { useSummaryPageContext } from "../-summaryPageContext";
import { useDeflator } from "../-useDeflator";

export interface Data {
  accountId: string;
  accountName: string;
  date: string;
  dateLabel: string;
  value: number;
}

type PivotedRow = {
  date: string;
  dateLabel: string;
} & Record<string, number | string>;

function pivotData(data: Data[]) {
  // 1. Get all unique account names first to ensure every row has every key
  const accountNames = Array.from(new Set(data.map((d) => d.accountName)));

  // We calculate totals by accountId to sort the returned keys by value
  const idTotals = rollup(
    data,
    (v) => sum(v, (d) => d.value),
    (d) => d.accountId,
  );

  const accountIds = Array.from(idTotals.keys()).sort(
    (a, b) => (idTotals.get(b) || 0) - (idTotals.get(a) || 0),
  );

  const groupedByDate = groupBy(data, (d) => d.date);

  const pivoted = Array.from(groupedByDate, ([date, records]): PivotedRow => {
    // 2. Initialize the row with metadata
    const row: PivotedRow = {
      date: date,
      dateLabel: records[0].dateLabel,
    };

    // 3. Pre-fill account keys with 0 to prevent 'undefined' in charts
    accountNames.forEach((name) => {
      row[name] = 0;
    });

    // 4. Fill in the actual values
    records.forEach((d) => {
      row[d.accountName] = d.value;
    });

    return row;
  });

  return {
    data: pivoted,
    keys: accountIds, // Now returning accountIds as requested
  };
}

export const DetailedIncomeBarPlot = () => {
  const { db } = useDB();
  const { bookId } = useBook();
  const { user } = useAuth();
  const dbconfig = getConfig(user);
  const { dateRange, chartPeriodicity, hideAccounts } = useSummaryPageContext();
  const { taxes } = useTaxByPeriod(chartPeriodicity, hideAccounts);
  const { deflate } = useDeflator();
  const { locale } = useLocale();
  const { t } = useTranslation();
  const otherAccountLabel = t("summary.plots.otherAccount");
  const { hidden, toggle } = useHiddenSeries();

  const { data: transactData } = useQuery(
    transactByAccountOptions({
      db,
      bookId,
      accountIds: [dbconfig.income],
      periodicity: chartPeriodicity,
      select: useCallback(
        (rawData: TransactData) => {
          if (rawData && taxes) {
            // Taxes (income tax, social security, ...) come off the main income source, the
            // account that earned the most, so the base salary is shown after tax.
            const totals = new Map<string, number>();
            for (const d of rawData)
              totals.set(d.accountId, (totals.get(d.accountId) ?? 0) - d.value);
            const base = [...totals].sort((a, b) => b[1] - a[1])[0]?.[0];
            const { data, keys } = pivotData(
              rawData
                .map((d) => {
                  const tax = d.accountId === base ? (taxes.get(d.date) ?? 0) : 0;
                  return { ...d, value: -deflate(d.value, d.date) - deflate(tax, d.date) };
                })
                .filter((d) => d.date >= (dateRange.from.toISODate() ?? ""))
                .filter((d) => d.date <= (dateRange.to.toISODate() ?? "")),
            );
            return { data, keys };
          }
          return { data: undefined, keys: undefined };
        },
        [dateRange, deflate, taxes],
      ),
    }),
  );

  const { data, keys } = transactData ?? { data: undefined, keys: undefined };

  const { data: keyNames } = useQuery(
    accountsOptions({
      db,
      bookId,
      accountIds: [dbconfig.income],
      // The React Compiler memoizes this; a manual useCallback here is one it cannot preserve.
      select: (accounts: AccountsData) =>
        keys?.map((k) => accounts.find((a) => a.id == k)?.name ?? otherAccountLabel),
    }),
  );

  const valueFormatter = useMemo(
    () => (number: number) => formatCurrency(number, locale, { digits: 1, compact: true }),
    [locale],
  );

  if (!data || !dateRange || !keyNames) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <BarLoader />
      </div>
    );
  }

  // Colours go with the source, not its position among the visible ones.
  const sources = [...new Set(keyNames)].map((name, i) => ({
    name,
    color: AvailableChartColors[i % AvailableChartColors.length],
  }));
  const visible = sources.filter((s) => !hidden.has(s.name));
  const [, cap] = outlierDomain(
    data.map((row) => visible.reduce((sum, s) => sum + Number(row[s.name] ?? 0), 0)),
  );

  return (
    <div className="h-full flex flex-col [&_text]:text-[10px]">
      <BarChart
        className="min-h-0 flex-1"
        type="stacked"
        data={data}
        index="dateLabel"
        categories={visible.map((s) => s.name)}
        colors={visible.map((s) => s.color)}
        showLegend={false}
        yAxisWidth={56}
        maxValue={typeof cap === "number" ? cap : undefined}
        valueFormatter={valueFormatter}
      />
      <ToggleLegend
        items={sources.map((s) => ({
          key: s.name,
          label: s.name,
          color: `var(--color-${s.color}-500)`,
        }))}
        hidden={hidden}
        onToggle={toggle}
      />
    </div>
  );
};
