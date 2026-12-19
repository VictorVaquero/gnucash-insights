// Calendar periods (month, quarter, year) as string keys: "2026-12", "2026-Q4", "2026".

import { monthRange, shiftMonth, type StackPeriodicity } from "./analytics";

const SIZE: Record<StackPeriodicity, number> = { monthly: 1, quarterly: 3, yearly: 12 };

export const periodOf = (month: string, periodicity: StackPeriodicity): string => {
  if (periodicity === "monthly") return month;
  if (periodicity === "yearly") return month.slice(0, 4);
  return `${month.slice(0, 4)}-Q${Math.floor((Number(month.slice(5, 7)) - 1) / 3) + 1}`;
};

/** The months that make up a period, oldest first. */
export const periodMonths = (key: string): string[] => {
  const year = key.slice(0, 4);
  if (key.length === 4) return monthRange(`${year}-01`, `${year}-12`);
  if (!key.includes("Q")) return [key];
  const first = `${year}-${String(Number(key.slice(-1)) * 3 - 2).padStart(2, "0")}`;
  return monthRange(first, shiftMonth(first, 2));
};

export const shiftPeriod = (key: string, delta: number): string => {
  const periodicity = key.length === 4 ? "yearly" : key.includes("Q") ? "quarterly" : "monthly";
  const month = shiftMonth(periodMonths(key)[0], delta * SIZE[periodicity]);
  return periodOf(month, periodicity);
};

/** Every period from the month `from` to the month `to`, oldest first. */
export const periodsBetween = (
  from: string,
  to: string,
  periodicity: StackPeriodicity,
): string[] => [...new Set(monthRange(from, to).map((m) => periodOf(m, periodicity)))];

/**
 * The months of a period that have happened by `end`, and the same stretch of another period,
 * so an unfinished quarter or year is not compared against a whole one.
 */
export const comparableMonths = (key: string, end: string, delta: number) => {
  const months = periodMonths(key).filter((m) => m <= end);
  const other = periodMonths(shiftPeriod(key, delta)).slice(0, months.length);
  return { months, other };
};
