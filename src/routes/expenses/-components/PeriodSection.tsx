import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { detectRecurring, type ExpenseTx, type StackPeriodicity } from "@/common/analytics";
import { comparableMonths, periodMonths, periodOf, shiftPeriod } from "@/common/periods";

import { LargestPurchases } from "./LargestPurchases";
import { PeriodPicker } from "./PeriodPicker";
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
        <h2 className="text-lg font-semibold">{t("expenses.period.title")}</h2>
        <PeriodPicker
          periodicity={periodicity}
          onPeriodicity={(p) => {
            setPeriodicity(p);
            setBack(0);
          }}
          label={label(key)}
          note={unfinished ? t("expenses.period.unfinished") : undefined}
          onPrevious={months[0] > first ? () => setBack(back + 1) : undefined}
          onNext={back > 0 ? () => setBack(back - 1) : undefined}
        />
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
