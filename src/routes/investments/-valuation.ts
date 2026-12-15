import { pricePoints } from "./-portfolioSeries";
import type { Lot, PricePoint } from "./-useHoldings";

export interface Valued {
  id: string;
  lots: Lot[];
  priceHistory: PricePoint[];
  isDeposit: boolean;
}

/**
 * What a holding is worth on a day, minus what the ledger carries it at: add it to a ledger
 * balance to get the market value. Without any price yet the ledger figure stands.
 */
export const gainOverBook = (holding: Valued, date: string): number => {
  let quantity = 0;
  let book = 0;
  for (const l of holding.lots) {
    if (l.date > date) continue;
    quantity += l.quantity;
    book += l.value + (l.interest ?? 0);
  }
  if (holding.isDeposit) return quantity - book;
  const price = pricePoints(holding)
    .filter((p) => p.date <= date)
    .at(-1)?.value;
  return price == null ? 0 : quantity * price - book;
};
