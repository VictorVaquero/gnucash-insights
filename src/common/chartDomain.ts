type Bound = number | "auto";

const quantile = (sorted: number[], q: number) => sorted[Math.round((sorted.length - 1) * q)];

/** Rounded away from zero to two significant digits, so the capped tick reads cleanly. */
const roundOut = (v: number) => {
  if (v === 0) return 0;
  const step = 10 ** (Math.floor(Math.log10(Math.abs(v))) - 1);
  return Math.sign(v) * Math.ceil(Math.abs(v) / step) * step;
};

/**
 * Y-axis bounds that stop a few extreme points from flattening everything else. A side is
 * capped only when its extreme lies far beyond the bulk of the data (5th to 95th percentile);
 * the points past the cap run off the chart and the tooltip still shows their real value.
 * Use with `allowDataOverflow`.
 */
export const outlierDomain = (values: (number | null | undefined)[]): [Bound, Bound] => {
  const sorted = values.filter((v): v is number => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length < 8) return ["auto", "auto"];
  const low = quantile(sorted, 0.05);
  const high = quantile(sorted, 0.95);
  const spread = high - low || Math.abs(high);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  return [
    min < low - spread ? roundOut(low - spread / 2) : min < 0 ? "auto" : 0,
    max > high + spread ? roundOut(high + spread / 2) : "auto",
  ];
};

/**
 * A savings rate never passes 100%, but a month with next to no income can sink to thousands of
 * percent below zero, and drag a year of the average with it: the axis stops at -100%.
 */
export const savingsRateDomain: [(min: number) => number, number] = [
  (min) => Math.max(-100, Math.min(0, Math.floor(min / 25) * 25)),
  100,
];
