import { DateTime } from "luxon";
import { useCallback, useMemo } from "react";

import { useDomain } from "@/hooks/useDB";
import { useHoldings } from "@/routes/investments/-useHoldings";
import { gainOverBook } from "@/routes/investments/-valuation";

type Period = "monthly" | "quarterly" | "yearly";

const UNIT = { monthly: "month", quarterly: "quarter", yearly: "year" } as const;
const LATEST = "9999-12-31";

/**
 * Turns ledger balances (what was paid) into market values, so every total on the page agrees
 * with the Investments page. The period that reaches the end of the data uses the newest prices.
 */
export const useMarketGain = () => {
  const { holdings } = useHoldings();
  const { to } = useDomain();
  const lastDay = to?.toISODate() ?? LATEST;
  const byId = useMemo(
    () => new Map(holdings.map((h) => [h.accountId, { id: h.accountId, ...h }])),
    [holdings],
  );

  /** `date` is any day of the period; without one, today's value. */
  const dayOf = useCallback(
    (date: string | undefined, period: Period) => {
      if (!date) return LATEST;
      const end = DateTime.fromISO(date).endOf(UNIT[period]).toISODate() ?? LATEST;
      return end >= lastDay ? LATEST : end;
    },
    [lastDay],
  );

  const gainOf = useCallback(
    (accountId: string, date?: string, period: Period = "monthly") => {
      const holding = byId.get(accountId);
      return holding ? gainOverBook(holding, dayOf(date, period)) : 0;
    },
    [byId, dayOf],
  );

  const totalGain = useCallback(
    (date?: string, period: Period = "monthly") => {
      const day = dayOf(date, period);
      return [...byId.values()].reduce((sum, h) => sum + gainOverBook(h, day), 0);
    },
    [byId, dayOf],
  );

  return { gainOf, totalGain };
};
