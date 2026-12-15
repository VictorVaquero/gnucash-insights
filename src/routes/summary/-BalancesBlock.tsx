import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { formatCurrency } from "@/common/utils.ts";
import { KpiRow } from "@/components/KpiRow.tsx";
import { useAuth } from "@/contexts/useAuthContext";
import { splitSumOptions } from "@/db/queries/global";
import { getConfig } from "@/db/utils";
import { useBrokerCash } from "@/hooks/useBrokerCash";
import { useBook, useDB } from "@/hooks/useDB";
import { useMarketGain } from "@/hooks/useMarketGain";
import { useLocale } from "@/hooks/useLocale";
import { cn } from "@/lib/utils";

export const BalancesBlock = (props: { className?: string }) => {
  const { db } = useDB();
  const { bookId } = useBook();
  const { user } = useAuth();
  const dbconf = getConfig(user);

  const { data: checking } = useQuery(splitSumOptions(db, bookId, [dbconf.checking]));
  const { data: savings } = useQuery(splitSumOptions(db, bookId, [dbconf.savings]));
  const { data: assets } = useQuery(splitSumOptions(db, bookId, [dbconf.assets]));
  const { data: investments } = useQuery(splitSumOptions(db, bookId, [dbconf.investments]));
  const { data: taxes } = useQuery(splitSumOptions(db, bookId, [dbconf.taxes]));
  const brokerCash = useBrokerCash();
  const { locale } = useLocale();
  const { t } = useTranslation();
  // Cash waiting in a broker account sits under Investments in the ledger but isn't invested.
  // Holdings count at market value, the same figure the Investments page shows.
  const gain = useMarketGain().totalGain();
  const invested = (investments ?? 0) - brokerCash + gain;
  // Whatever the total holds that is not one of the rows above (cash, other accounts).
  const otherAssets = (assets ?? 0) - (checking ?? 0) - (savings ?? 0) - (investments ?? 0);

  return (
    <div className={cn(props.className)}>
      <p className="text-xs font-medium text-muted-foreground mb-1">
        {t("summary.balances.heading")}
      </p>
      <section className="flex flex-col">
        <KpiRow
          name={t("summary.balances.assetsTotal")}
          value={formatCurrency((assets ?? 0) + gain, locale, { compact: true })}
          emphasis
        />
        <KpiRow
          name={t("summary.balances.checking")}
          value={formatCurrency(checking ?? 0, locale, { compact: true })}
          indent
        />
        <KpiRow
          name={t("summary.balances.savings")}
          value={formatCurrency(savings ?? 0, locale, { compact: true })}
          indent
        />
        <KpiRow
          name={t("summary.balances.investment")}
          value={formatCurrency(invested, locale, { compact: true })}
          indent
        />
        {Math.abs(brokerCash) >= 0.5 && (
          <KpiRow
            name={t("summary.balances.brokerCash")}
            value={formatCurrency(brokerCash, locale, { compact: true })}
            indent
          />
        )}
        {Math.abs(otherAssets) >= 0.5 && (
          <KpiRow
            name={t("summary.balances.otherAssets")}
            value={formatCurrency(otherAssets, locale, { compact: true })}
            indent
          />
        )}
        <KpiRow
          name={t("summary.balances.taxes")}
          value={formatCurrency(taxes ?? 0, locale, { compact: true })}
          color="text-red-600"
        />
      </section>
    </div>
  );
};
