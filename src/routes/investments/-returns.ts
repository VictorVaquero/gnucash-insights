import type { Cashflow } from "@/common/finance";
import { xirr } from "@/common/finance";
import type { Lot, PricePoint } from "./-useHoldings";

/** Below this, even an annualised rate is only a few days extrapolated, so it is left out. */
export const MIN_ANNUALIZE_DAYS = 30;

const CASH_NAME = /\b(cash|efectivo|liquidez|saldo|wallet|monedero)\b/i;

export const isCashName = (name: string): boolean => CASH_NAME.test(name);

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Interest paid outside a deposit is recognised by naming it: the holding's name is a word of
 * the income account or of the transaction description ("Intereses letras" for "Letras").
 */
export const mentions = (text: string | null | undefined, holdingName: string): boolean =>
  !!text && ` ${plain(text).replace(/[^\p{L}\p{N}]+/gu, " ")} `.includes(` ${plain(holdingName)} `);

/**
 * Cash-like holdings are parking spots for money moving between investments: they have no
 * market of their own (no quotes, or a price pinned at 1), so any "return" on them is just
 * the timing of transfers, never a real gain or loss.
 */
export const isCashLike = (name: string, priceHistory: PricePoint[]): boolean => {
  if (CASH_NAME.test(name)) return true;
  if (priceHistory.length === 0) return false;
  return priceHistory.every((p) => Math.abs(p.value - 1) < 0.005);
};

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

/** Days between the first and last cashflow (a still-open holding ends today via its value). */
export const spanDays = (cashflows: Cashflow[]): number => {
  if (cashflows.length < 2) return 0;
  const dates = cashflows.map((c) => c.date).sort();
  return days(dates[0], dates[dates.length - 1]);
};

/**
 * Return annualised over the period the holding was actually open (first purchase to last
 * sale, or today if still held). A closed position ends at its last sale -- no stale market value is added -- and open ones
 * end today with their current value.
 */
export const annualizedReturn = (cashflows: Cashflow[]): number | null =>
  spanDays(cashflows) >= MIN_ANNUALIZE_DAYS ? xirr(cashflows) : null;

export const heldDays = (lots: Lot[], isClosed: boolean, today: string): number => {
  if (lots.length === 0) return 0;
  const dates = lots.map((l) => l.date).sort();
  return days(dates[0], isClosed ? dates[dates.length - 1] : today);
};
