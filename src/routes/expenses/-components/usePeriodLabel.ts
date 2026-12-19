import { DateTime } from "luxon";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { useLocale } from "@/hooks/useLocale";

/** "diciembre 2026", "T4 2026" or "2026" for a period key. */
export const usePeriodLabel = () => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  return useCallback(
    (key: string, short = false) => {
      if (key.length === 4) return key;
      if (key.includes("Q"))
        return t("expenses.period.quarter", { quarter: key.slice(-1), year: key.slice(0, 4) });
      return DateTime.fromISO(`${key}-01`)
        .setLocale(locale)
        .toFormat(short ? "LLL yy" : "LLLL yyyy");
    },
    [t, locale],
  );
};
