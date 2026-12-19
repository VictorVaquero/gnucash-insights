import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { detectRecurring, type ExpenseTx, type StackPeriodicity } from "@/common/analytics";
import { comparableMonths, periodMonths, periodOf, shiftPeriod } from "@/common/periods";
import { PeriodicityTabs } from "@/components/PeriodicityTabs";
import { Button } from "@/components/ui/button";

import { LargestPurchases } from "./LargestPurchases";
import { RecurringPanel } from "./RecurringPanel";
import { SpendTreemap } from "./SpendTreemap";
import { usePeriodLabel } from "./usePeriodLabel";

/** One month, quarter or year at a time: the map of spending, the bills and the big buys. */
export const PeriodSection = (props: { txs: ExpenseTx[]; end: string }) => {
  const { t } = useTranslation();
  const label = usePeriodLabel();
  const [periodicity, setPeriodicity] = useState<StackPeriodicity>("monthly");
  // How many periods back from the latest one.
  const [back, setBack] = useState(0);

  const { txs, end } = props;
  const key = shiftPeriod(periodOf(end, periodicity), -back);
  const first = txs.reduce((a, tx) => (tx.month < a ? tx.month : a), end);
  const { months, other } = comparableMonths(key, end, -1);
  const lastMonth = months[months.length - 1];
  const unfinished = periodMonths(key).some((m) => m >= end);

  const recurring = useMemo(() => detectRecurring(txs, lastMonth), [txs, lastMonth]);
  const periodTxs = txs.filter((tx) => tx.month >= months[0] && tx.month <= lastMonth);
  const previousKey = shiftPeriod(key, -1);
  const previousLabel =
    other.length < periodMonths(previousKey).length
      ? t("expenses.period.samePart", { period: label(previousKey) })
      : label(previousKey);

  return (
    <section aria-label={t("expenses.period.title")} className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodicityTabs
          activeMode={periodicity}
          onChange={(p) => {
            setPeriodicity(p);
            setBack(0);
          }}
        />
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label={t("expenses.period.previous")}
            disabled={months[0] <= first}
            onClick={() => setBack(back + 1)}
          >
            ‹
          </Button>
          <p className="min-w-36 text-center text-sm font-semibold" aria-live="polite">
            {label(key)}
            {unfinished && (
              <span className="block text-xs font-normal text-muted-foreground">
                {t("expenses.period.unfinished")}
              </span>
            )}
          </p>
          <Button
            variant="outline"
            size="sm"
            aria-label={t("expenses.period.next")}
            disabled={back === 0}
            onClick={() => setBack(back - 1)}
          >
            ›
          </Button>
        </div>
      </div>

      <SpendTreemap
        txs={txs}
        months={months}
        previousMonths={other}
        previousLabel={previousLabel}
      />
      <RecurringPanel txs={txs} recurring={recurring} months={months} periodicity={periodicity} />
      <LargestPurchases txs={periodTxs} recurringKeys={new Set(recurring.map((r) => r.key))} />
    </section>
  );
};
