/** Eight hues told apart also with colour blindness; the order matters (neighbours differ). */
const HUES = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];
const REST = "var(--color-slate-400)";

/**
 * One hue per category, handed out by all-time spending so that a category keeps its colour
 * whatever period or filter is shown. Categories past the eighth share a neutral grey.
 */
export const categoryColors = (
  txs: { categoryId: string; amount: number }[],
): ((categoryId: string) => string) => {
  const totals = new Map<string, number>();
  for (const tx of txs) totals.set(tx.categoryId, (totals.get(tx.categoryId) ?? 0) + tx.amount);
  const ranked = [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const hueOf = new Map(ranked.slice(0, HUES.length).map(([id], i) => [id, HUES[i]]));
  return (categoryId) => hueOf.get(categoryId) ?? REST;
};
