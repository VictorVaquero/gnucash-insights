import { useTranslation } from "react-i18next";

import { useIsNarrowViewport } from "@/common/utils";
import { DateRangeSlider } from "@/components/DateSlider";
import { FilterSheet } from "@/components/FilterSheet";
import { PeriodicityTabs } from "@/components/PeriodicityTabs";
import { Card, CardContent } from "@/components/ui/card";
import { MultiSelectTree } from "@/components/features/AccountsDropdown";
import { useAuth } from "@/contexts/useAuthContext";
import { accountsOptions } from "@/db/queries/global";
import { getConfig } from "@/db/utils";
import { useBook, useDB, useDomain } from "@/hooks/useDB";
import { useQuery } from "@tanstack/react-query";
import { DateRangePresets } from "./-DateRangePresets";
import { DeflateToggle } from "./-DeflateToggle";
import { useSummaryPageContext } from "./-summaryPageContext";

export const SettingsBlock = () => {
  const { bookId } = useBook();
  const { db } = useDB();
  const { user } = useAuth();
  const dbconf = getConfig(user);
  const { data: accounts } = useQuery(
    accountsOptions({ db, bookId, accountIds: [dbconf.expenses] }),
  );

  const {
    dateRange,
    setDateRange,
    chartPeriodicity: chartMode,
    setChartPeriodicity: setChartMode,
  } = useSummaryPageContext();
  const { from, to } = useDomain();

  const options = accounts ?? [];
  const isNarrowViewport = useIsNarrowViewport();
  const { t } = useTranslation();

  const toolbar = (
    <div className="flex flex-row flex-wrap items-center gap-2">
      <PeriodicityTabs activeMode={chartMode} onChange={setChartMode} />
      <MultiSelectTree options={options} />
      <DeflateToggle />
    </div>
  );
  const presets = from && to && (
    <DateRangePresets
      domainFrom={from}
      domainTo={to}
      dateRange={dateRange}
      onChange={setDateRange}
      chipsOnly={isNarrowViewport}
    />
  );

  // Phones: the slider is all that shows; everything else waits behind "More filters".
  if (isNarrowViewport) {
    return (
      <section aria-label={t("summary.sections.settings")} className="flex flex-col gap-1 px-1">
        {from && to && (
          <DateRangeSlider
            min={from.toString()}
            max={to.toString()}
            value={dateRange}
            onChange={setDateRange}
            commitOnRelease
          />
        )}
        <div className="self-end">
          <FilterSheet count={0} label={t("filterSheet.more")}>
            {presets}
            {toolbar}
          </FilterSheet>
        </div>
      </section>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-row flex-wrap items-center justify-between gap-3 py-3">
        {toolbar}
        {presets}
      </CardContent>
    </Card>
  );
};
