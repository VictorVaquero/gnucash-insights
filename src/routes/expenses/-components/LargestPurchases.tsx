import { DateTime } from "luxon";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { largestPurchases, type ExpenseTx } from "@/common/analytics";
import { formatCurrency, formatNumber } from "@/common/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/hooks/useLocale";

/**
 * The biggest single purchases: separates "one big thing" from "a drift in my baseline".
 * Bills are left out unless asked for, and a name is listed once however often it repeats.
 */
export const LargestPurchases = (props: {
  /** Splits of the period being looked at. */
  txs: ExpenseTx[];
  recurringKeys: Set<string>;
  className?: string;
}) => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [withBills, setWithBills] = useState(false);
  const rows = largestPurchases(props.txs, {
    limit: 10,
    exclude: withBills ? undefined : props.recurringKeys,
  });
  const total = props.txs.reduce((s, tx) => s + tx.amount, 0);
  const money = (v: number) => formatCurrency(v, locale, { digits: 0 });

  return (
    <Card className={props.className}>
      <CardHeader className="flex-wrap gap-2">
        <CardTitle>{t("expenses.largest.title")}</CardTitle>
        <label className="flex min-h-6 items-center gap-2 text-xs text-muted-foreground">
          <Checkbox checked={withBills} onCheckedChange={(v) => setWithBills(v === true)} />
          {t("expenses.largest.withRecurring")}
        </label>
      </CardHeader>
      <CardContent>
        {rows.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("expenses.treemap.empty")}
          </p>
        )}
        <ul>
          {rows.map((tx, i) => (
            <li
              key={`${tx.date}-${i}`}
              className="flex items-center justify-between gap-3 border-b border-border/60 py-1.5 last:border-b-0"
            >
              <div className="min-w-0">
                <p className="truncate text-sm">{tx.description || tx.accountName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {DateTime.fromISO(tx.date).setLocale(locale).toLocaleString(DateTime.DATE_MED)} ·{" "}
                  {tx.accountName === tx.categoryName
                    ? tx.categoryName
                    : `${tx.categoryName} · ${tx.accountName}`}
                  {tx.notes && ` · ${tx.notes}`}
                </p>
                {tx.times > 1 && (
                  <p className="truncate text-xs text-muted-foreground">
                    {t("expenses.largest.repeated", {
                      count: tx.times,
                      total: money(tx.timesTotal),
                    })}
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-sm font-semibold">{money(tx.amount)}</p>
                {total > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {formatNumber((tx.amount / total) * 100, locale, { digits: 0 })}%
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
};
