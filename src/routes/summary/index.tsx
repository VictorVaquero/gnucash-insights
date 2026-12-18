import { createFileRoute, redirect } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { accountsOptions } from "@/db/queries/global";
import { netCostsYearMonthOptions, transactsSumOptions } from "@/db/queries/summary";

import {
  assetsDebtsYearMonthOptions,
  profitLossYearMonthOptions,
  taxesYearMonthOptions,
} from "@/db/queries/summary";
import { getConfig } from "@/db/utils";
import { useIsNarrowViewport } from "@/common/utils";
import { ChartAccordion } from "@/components/charts/ChartAccordion";
import { ChartCard } from "@/components/charts/ChartCard";
import { ExpandableRegion } from "@/components/charts/ExpandableRegion";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { BalancesBlock } from "@/routes/summary/-BalancesBlock.tsx";
import { BudgetVsActual } from "@/routes/summary/-BudgetVsActual.tsx";
import { InsightsStrip } from "@/routes/summary/-InsightsStrip.tsx";
import { ForecastPlot } from "@/routes/summary/-plots/ForecastPlot.tsx";
import { SavingsRatePlot } from "@/routes/summary/-plots/SavingsRatePlot.tsx";
import { KpiBlock } from "@/routes/summary/-KpiBlock.tsx";
import { RecurringExpenses } from "@/routes/summary/-RecurringExpenses.tsx";
import { SavingsBlock } from "@/routes/summary/-SavingsBlock.tsx";
import { TopMovers } from "@/routes/summary/-TopMovers.tsx";
import { AssetAccountsPlot } from "@/routes/summary/-plots/AssetAccountsPlot.tsx";
import { IncomeExpensesPlot } from "@/routes/summary/-plots/IncomeExpensesPlot.tsx";
import { NetWorthTrendPlot } from "@/routes/summary/-plots/NetWorthTrendPlot.tsx";
import { CategorySpendPlot } from "./-plots/CategorySpendPlot";
import { SettingsBlock } from "./-SettingsBlock";
import { SummaryPageContextProvider } from "./-summaryPageContext";
import { DetailedIncomeBarPlot } from "./-plots/DetailedIncomeBarPlot";

const FULL_AREA = "sm:col-span-2 md:row-span-2 min-h-[28rem] md:min-h-0";
const FULL_ROW = "md:col-span-2 min-h-[28rem]";

const Summary = () => {
  const { t } = useTranslation();
  const isNarrowViewport = useIsNarrowViewport();
  return (
    <SummaryPageContextProvider>
      <ChartAccordion>
        <div className="w-full md:min-h-full p-4 sm:p-10 pt-6 flex flex-col gap-y-6">
          <h1 className="text-xl font-semibold tracking-tight max-md:hidden">
            {t("routes.summary.title")}
          </h1>
          <SettingsBlock />
          <div className="flex flex-col gap-y-6 md:flex-1">
            <KpiBlock />
            <InsightsStrip />
            {/* Expanded: twice as tall, the rows below move down. */}
            <ExpandableRegion
              className="h-72 md:h-80 shrink-0"
              expandedClassName="h-[36rem] md:h-[40rem]"
            >
              <ChartCard title={t("summary.charts.netWorthTrend")}>
                <NetWorthTrendPlot />
              </ChartCard>
            </ExpandableRegion>
            <div className="flex flex-col lg:flex-row gap-6 md:flex-1 lg:min-h-[32rem]">
              <CollapsibleSection
                title={t("summary.sections.details")}
                defaultOpen={!isNarrowViewport}
                className="lg:w-72 lg:shrink-0 lg:self-start"
              >
                <BalancesBlock />
                <SavingsBlock />
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">
                    {t("summary.sections.topMovers")}
                  </p>
                  <TopMovers />
                </div>
              </CollapsibleSection>
              {/* Expanded: one chart takes the full width and both rows, the other three step aside. */}
              <ExpandableRegion
                hideOthers
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-6 md:auto-rows-[20rem] lg:auto-rows-auto lg:grid-rows-2 lg:flex-1 lg:min-w-0 lg:min-h-0"
              >
                <ChartCard
                  title={t("summary.charts.assets")}
                  collapsedOnPhone
                  expandedClassName={FULL_AREA}
                >
                  <AssetAccountsPlot />
                </ChartCard>
                <ChartCard
                  title={t("summary.charts.incomeVsExpenses")}
                  collapsedOnPhone
                  defaultOpenOnPhone
                  expandedClassName={FULL_AREA}
                >
                  <IncomeExpensesPlot />
                </ChartCard>
                <ChartCard
                  title={t("summary.charts.expensesByCategory")}
                  collapsedOnPhone
                  expandedClassName={FULL_AREA}
                >
                  <CategorySpendPlot />
                </ChartCard>
                <ChartCard
                  title={t("summary.charts.incomeByCategory")}
                  collapsedOnPhone
                  expandedClassName={FULL_AREA}
                >
                  <DetailedIncomeBarPlot />
                </ChartCard>
              </ExpandableRegion>
            </div>
          </div>
          <ExpandableRegion className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-6 max-md:-mt-4">
            <ChartCard
              title={t("summary.charts.savingsRate")}
              collapsedOnPhone
              expandedClassName={FULL_ROW}
            >
              <SavingsRatePlot />
            </ChartCard>
            <ChartCard
              title={t("summary.charts.forecast")}
              collapsedOnPhone
              expandedClassName={FULL_ROW}
            >
              <ForecastPlot />
            </ChartCard>
          </ExpandableRegion>
          {/* Expanded: full width and taller, the other card moves below it. */}
          <ExpandableRegion className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-6 max-md:-mt-4">
            <ChartCard
              title={t("summary.charts.budgetVsActual")}
              collapsedOnPhone
              expandedClassName={FULL_ROW}
            >
              <BudgetVsActual />
            </ChartCard>
            <ChartCard
              title={t("summary.charts.recurringExpenses")}
              collapsedOnPhone
              expandedClassName={FULL_ROW}
            >
              <RecurringExpenses />
            </ChartCard>
          </ExpandableRegion>
        </div>
      </ChartAccordion>
    </SummaryPageContextProvider>
  );
};

export const Route = createFileRoute("/summary/")({
  component: Summary,
  beforeLoad: async ({ location, context: { auth } }) => {
    if (auth && !auth.isAuthenticated()) {
      throw redirect({
        to: "/login",
        search: { redirect: location.href },
      });
    }
    return { title: "routes.summary.title" };
  },
  loader: ({ context: { queryClient, db, bookId, auth } }) => {
    if (db && bookId && auth?.user) {
      const dbconf = getConfig(auth.user);
      queryClient.ensureQueryData(accountsOptions({ db, bookId }));
      queryClient.ensureQueryData(netCostsYearMonthOptions({ db, user: auth.user, bookId }));
      queryClient.ensureQueryData(assetsDebtsYearMonthOptions({ db, user: auth.user, bookId }));
      queryClient.ensureQueryData(
        transactsSumOptions({
          db,
          bookId,
          accountIds: [dbconf.income],
          periodicity: "monthly",
        }),
      );
      queryClient.ensureQueryData(taxesYearMonthOptions({ db, user: auth.user, bookId }));
      queryClient.ensureQueryData(profitLossYearMonthOptions({ db, user: auth.user, bookId }));
    }
  },
});
