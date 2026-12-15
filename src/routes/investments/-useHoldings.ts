import { useQuery } from "@tanstack/react-query";
import { DateTime } from "luxon";
import { useMemo } from "react";

import { type Cashflow } from "@/common/finance";
import { useAuth } from "@/contexts/useAuthContext";
import {
  commodityPricesOptions,
  holdingAccountsOptions,
  holdingLotsOptions,
  incomeSplitsOptions,
} from "@/db/queries/investments";
import { getConfig } from "@/db/utils";
import { useBook, useDB } from "@/hooks/useDB";
import { useDeflator } from "./-useDeflator";
import { pricePoints } from "./-portfolioSeries";
import { annualizedReturn, heldDays, isCashName, isFixedPrice, mentions } from "./-returns";

export interface PricePoint {
  date: string;
  value: number;
}

export interface Lot {
  date: string;
  quantity: number;
  value: number;
  /** Interest credited to the holding itself: it adds to the balance but was never invested. */
  interest?: number;
}

export interface Holding {
  accountId: string;
  name: string;
  /** Broker / platform the holding lives in (Degiro, Ing, ...), if it sits under one. */
  platform: string | null;
  /** Readable name for lists and charts: "name · platform". */
  label: string;
  ticker: string | null;
  commodityName: string | null;
  quantity: number;
  price: number | null;
  priceDate: string | null;
  marketValue: number;
  /** Total bought. */
  costBasis: number;
  /** Total cashed in from sales. */
  proceeds: number;
  /** Interest paid out to another account. */
  income: { date: string; value: number }[];
  /** Money lent at face value (bills, term deposits): no market price, earns interest. */
  isDeposit: boolean;
  /** Everything sold out: the gain is fully realised. */
  isClosed: boolean;
  /** Cash parking spot between investments: no real return, left out of gain and XIRR. */
  isCash: boolean;
  isFixedPrice: boolean;
  /** Days from first purchase to the last sale (closed) or today (open). */
  heldDays: number;
  gain: number;
  gainPct: number | null;
  xirrNominal: number | null;
  xirrReal: number | null;
  priceHistory: PricePoint[];
  lots: Lot[];
}

export interface Portfolio {
  holdings: Holding[];
  totalMarketValue: number;
  totalCostBasis: number;
  totalGain: number;
  totalGainPct: number | null;
  xirrNominal: number | null;
  xirrReal: number | null;
  isLoading: boolean;
}

/**
 * Combines the three raw investments queries (holding accounts, purchase lots, commodity
 * price history) into per-holding and portfolio-level figures: current market value, gain,
 * and money-weighted annualized return (XIRR), both nominal and inflation-adjusted.
 *
 * Cost basis only sums buy-side lots (doesn't proportionally reduce basis on a partial
 * sell) -- a deliberate simplification for this first cut, since GnuCash doesn't track
 * lot-level disposal method and full FIFO/average-cost accounting is out of scope here.
 */
export const useHoldings = (): Portfolio => {
  const { user } = useAuth();
  const { db } = useDB();
  const { bookId } = useBook();
  const { deflate } = useDeflator();
  const dbconf = getConfig(user);

  const accountsQuery = useQuery(
    holdingAccountsOptions({ db, bookId, investmentsAccountId: dbconf.investments }),
  );
  // Cash is not an investment: of the currency accounts only deposits stay.
  const holdingAccounts = useMemo(
    () => (accountsQuery.data ?? []).filter((a) => !a.isCurrency || !isCashName(a.name)),
    [accountsQuery.data],
  );

  const accountIds = useMemo(() => holdingAccounts.map((h) => h.id), [holdingAccounts]);
  const commodityIds = useMemo(() => holdingAccounts.map((h) => h.commodityId), [holdingAccounts]);

  const lotsQuery = useQuery(holdingLotsOptions({ db, bookId, accountIds }));
  const pricesQuery = useQuery(commodityPricesOptions({ db, bookId, commodityIds }));

  const incomeQuery = useQuery(incomeSplitsOptions({ db, bookId }));

  const isLoading =
    accountsQuery.isLoading ||
    (accountIds.length > 0 &&
      (lotsQuery.isLoading || pricesQuery.isLoading || incomeQuery.isLoading));

  return useMemo(() => {
    const today = DateTime.now().toISODate() ?? "";
    const lots = lotsQuery.data ?? [];
    const prices = pricesQuery.data ?? [];

    const incomeSplits = incomeQuery.data ?? [];
    const incomeByTransaction = new Map<string, number>();
    for (const i of incomeSplits) {
      incomeByTransaction.set(
        i.transactionId,
        (incomeByTransaction.get(i.transactionId) ?? 0) - i.value,
      );
    }
    // Grouping accounts (Investments, a broker) are in the currency too but never move.
    const accounts = holdingAccounts.filter(
      (a) => !a.isCurrency || lots.some((l) => l.accountId === a.id),
    );

    const holdings: Holding[] = accounts.map((account) => {
      const platform = account.parentId === dbconf.investments ? null : account.platform;
      const isDeposit = account.isCurrency;
      const ownLots = lots.filter((l) => l.accountId === account.id);
      const holdingLots: Lot[] = ownLots.map((l) => {
        const lot = { date: l.date.toISODate() ?? "", quantity: l.quantity, value: l.value };
        // Credited interest: money arriving that the income of the same transaction explains.
        const earned = incomeByTransaction.get(l.transactionId) ?? 0;
        return isDeposit && l.value > 0 && l.value <= earned + 0.005
          ? { ...lot, value: 0, interest: l.value }
          : lot;
      });

      // Interest paid elsewhere, from the day the money was first lent.
      const creditedHere = new Set(
        ownLots.filter((_, i) => holdingLots[i].interest).map((l) => l.transactionId),
      );
      const since = holdingLots[0]?.date ?? "";
      const income = !isDeposit
        ? []
        : incomeSplits
            .filter(
              (i) =>
                !creditedHere.has(i.transactionId) &&
                (mentions(i.accountName, account.name) || mentions(i.description, account.name)),
            )
            // Income is a credit (negative) in GnuCash.
            .map((i) => ({ date: i.date.toISODate() ?? "", value: -i.value }))
            .filter((i) => i.date >= since);
      const incomeTotal = income.reduce((sum, i) => sum + i.value, 0);

      const priceHistory: PricePoint[] = prices
        .filter((p) => p.commodityId === account.commodityId)
        .map((p) => ({ date: p.date.toISODate() ?? "", value: p.value }));

      const quantity = holdingLots.reduce((sum, l) => sum + l.quantity, 0);
      const costBasis = holdingLots
        .filter((l) => l.quantity > 0)
        .reduce((sum, l) => sum + l.value, 0);

      // The last price known, whether quoted or paid: a later purchase beats an old quote.
      const latestPrice = isDeposit
        ? undefined
        : pricePoints({ id: account.id, lots: holdingLots, priceHistory }).at(-1);
      const price = isDeposit ? 1 : (latestPrice?.value ?? null);
      const marketValue = price != null ? quantity * price : 0;

      // Sales count as money back: a holding sold at a profit is a gain, not a total loss
      // (its market value is 0 but the cash is in the proceeds).
      const proceeds = holdingLots
        .filter((l) => l.quantity < 0)
        .reduce((sum, l) => sum - l.value, 0);
      const isClosed = Math.abs(quantity) < 1e-6;

      const isCash = !isDeposit && isCashName(account.name);
      const gain = isCash ? 0 : marketValue + proceeds + incomeTotal - costBasis;
      const gainPct = !isCash && costBasis > 0 ? (gain / costBasis) * 100 : null;

      // Buys are cash out (negative), sells are cash in (positive); the split's own
      // sign already encodes this (positive value = money added to the holding).
      const cashflows: Cashflow[] = holdingLots.map((l) => ({ date: l.date, amount: -l.value }));
      cashflows.push(...income.map((i) => ({ date: i.date, amount: i.value })));
      if (marketValue > 0) cashflows.push({ date: today, amount: marketValue });
      const realCashflows: Cashflow[] = cashflows.map((cf) => ({
        date: cf.date,
        amount: deflate(cf.amount, cf.date),
      }));

      return {
        accountId: account.id,
        name: account.name,
        platform,
        label: platform ? `${account.name} · ${platform}` : account.name,
        ticker: account.ticker,
        commodityName: account.commodityName,
        quantity,
        price,
        priceDate: latestPrice?.date ?? null,
        marketValue,
        costBasis,
        proceeds,
        income,
        isDeposit,
        isClosed,
        isCash,
        isFixedPrice: isFixedPrice(priceHistory),
        heldDays: heldDays(holdingLots, isClosed, today),
        gain,
        gainPct,
        xirrNominal: isCash ? null : annualizedReturn(cashflows),
        xirrReal: isCash ? null : annualizedReturn(realCashflows),
        priceHistory,
        lots: holdingLots,
      };
    });

    // Cash only shuttles money between investments: it counts toward value, never toward returns.
    const real = holdings.filter((h) => !h.isCash);
    const totalMarketValue = holdings.reduce((sum, h) => sum + h.marketValue, 0);
    const realMarketValue = real.reduce((sum, h) => sum + h.marketValue, 0);
    const totalCostBasis = real.reduce((sum, h) => sum + h.costBasis, 0);
    const totalProceeds = real.reduce((sum, h) => sum + h.proceeds, 0);
    const totalIncome = real.flatMap((h) => h.income).reduce((sum, i) => sum + i.value, 0);
    const totalGain = realMarketValue + totalProceeds + totalIncome - totalCostBasis;
    const totalGainPct = totalCostBasis > 0 ? (totalGain / totalCostBasis) * 100 : null;

    const allCashflows: Cashflow[] = real.flatMap((h) => [
      ...h.lots.map((l) => ({ date: l.date, amount: -l.value })),
      ...h.income.map((i) => ({ date: i.date, amount: i.value })),
    ]);
    if (realMarketValue > 0) allCashflows.push({ date: today, amount: realMarketValue });
    const allRealCashflows: Cashflow[] = allCashflows.map((cf) => ({
      date: cf.date,
      amount: deflate(cf.amount, cf.date),
    }));

    return {
      holdings,
      totalMarketValue,
      totalCostBasis,
      totalGain,
      totalGainPct,
      xirrNominal: annualizedReturn(allCashflows),
      xirrReal: annualizedReturn(allRealCashflows),
      isLoading,
    };
  }, [
    holdingAccounts,
    lotsQuery.data,
    pricesQuery.data,
    incomeQuery.data,
    deflate,
    isLoading,
    dbconf.investments,
  ]);
};
