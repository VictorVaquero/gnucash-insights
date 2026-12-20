import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useHiddenSeries } from "@/hooks/useHiddenSeries";
import type { ExpenseTx } from "@/common/analytics";
import { categoryColors } from "@/common/categoryColors";
import { breakdown, type BreakdownNode, type BreakdownPath } from "@/common/breakdown";
import { squarify } from "@/common/treemap";
import { formatCurrency, formatNumber, useIsNarrowViewport } from "@/common/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/hooks/useLocale";
import { cn } from "@/lib/utils";

interface Step {
  path: BreakdownPath;
  name: string;
}

const Change = (props: { pct: number | null; className?: string }) => {
  const { locale } = useLocale();
  const { t } = useTranslation();
  if (props.pct == null) return <span className={props.className}>{t("expenses.trends.new")}</span>;
  const up = props.pct > 0;
  return (
    <span className={props.className}>
      {up ? "▲" : "▼"} {formatNumber(Math.abs(props.pct), locale, { digits: 0 })}%
    </span>
  );
};

/**
 * Spending as areas: the bigger the rectangle, the more money. Selecting a category opens its
 * accounts, and selecting an account opens what was bought. The list below the map has every
 * entry, including those too small to label.
 */
export const SpendTreemap = (props: {
  txs: ExpenseTx[];
  months: string[];
  previousMonths: string[];
  previousLabel: string;
}) => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isNarrow = useIsNarrowViewport();
  const [steps, setSteps] = useState<Step[]>([]);
  const path = steps.at(-1)?.path ?? {};
  // Hidden entries belong to the level they were hidden in.
  const level = `${path.categoryId ?? ""}/${path.accountId ?? ""}/`;
  const { hidden, toggle } = useHiddenSeries();
  const hiddenHere = new Set(
    [...hidden].filter((k) => k.startsWith(level)).map((k) => k.slice(level.length)),
  );
  const { nodes, total, previousTotal } = breakdown(
    props.txs,
    props.months,
    props.previousMonths,
    path,
    hiddenHere,
  );
  const shown = nodes.filter((n) => !n.hidden);
  const money = (v: number) => formatCurrency(v, locale, { digits: 0 });

  // Layout units only set the shape; tiles are placed in percentages of the box.
  const [width, height] = isNarrow ? [100, 120] : [250, 100];
  const rects = squarify(shown, width, height);
  const max = shown[0]?.value ?? 0;
  // Inside a category everything wears its hue, so the colour says where you are.
  const colorOfCategory = categoryColors(props.txs);
  const colorOf = (key: string) => colorOfCategory(path.categoryId ?? key);

  const canOpen = !path.accountId;
  const open = (node: BreakdownNode) =>
    setSteps([
      ...steps,
      {
        name: node.name,
        path: path.categoryId ? { ...path, accountId: node.key } : { categoryId: node.key },
      },
    ]);
  const describe = (n: BreakdownNode) =>
    `${n.name || t("expenses.treemap.unnamed")}: ${money(n.value)}, ${formatNumber(n.share * 100, locale, { digits: 0 })}%`;

  return (
    <Card>
      <CardHeader className="flex-wrap gap-2">
        <CardTitle>{t("expenses.treemap.title")}</CardTitle>
        <p className="text-sm tabular-nums">
          <span className="font-semibold">{money(total)}</span>{" "}
          {previousTotal > 0 && (
            <span className="text-xs text-muted-foreground">
              <Change
                pct={((total - previousTotal) / previousTotal) * 100}
                className={total > previousTotal ? "text-red-600" : "text-green-600"}
              />{" "}
              {t("expenses.treemap.vs", { period: props.previousLabel })}
            </span>
          )}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <nav
          aria-label={t("expenses.treemap.path")}
          className="flex flex-wrap items-center gap-1 text-xs"
        >
          <button
            type="button"
            onClick={() => setSteps([])}
            disabled={steps.length === 0}
            className="min-h-6 rounded underline enabled:text-brand disabled:no-underline"
          >
            {t("expenses.treemap.all")}
          </button>
          {steps.map((step, i) => (
            <span key={step.name} className="flex items-center gap-1">
              <span aria-hidden>›</span>
              <button
                type="button"
                onClick={() => setSteps(steps.slice(0, i + 1))}
                disabled={i === steps.length - 1}
                className="min-h-6 rounded underline enabled:text-brand disabled:no-underline"
              >
                {step.name}
              </button>
            </span>
          ))}
          {steps.length === 0 && (
            <span className="text-muted-foreground">· {t("expenses.treemap.hint")}</span>
          )}
        </nav>

        {nodes.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("expenses.treemap.empty")}
          </p>
        ) : (
          <>
            <div
              className="relative w-full"
              style={{ aspectRatio: `${width} / ${height}` }}
              data-testid="spend-treemap"
            >
              {rects.map((r) => {
                const share = (r.width * r.height) / (width * height);
                const big = r.width / width > (isNarrow ? 0.22 : 0.09) && share > 0.02;
                return (
                  <button
                    key={r.item.key}
                    type="button"
                    disabled={!canOpen}
                    onClick={() => open(r.item)}
                    title={describe(r.item)}
                    aria-label={describe(r.item)}
                    className={cn(
                      "absolute overflow-hidden rounded-sm border border-background p-1 text-left text-foreground",
                      canOpen && "cursor-pointer hover:brightness-110",
                    )}
                    style={{
                      left: `${(r.x / width) * 100}%`,
                      top: `${(r.y / height) * 100}%`,
                      width: `${(r.width / width) * 100}%`,
                      height: `${(r.height / height) * 100}%`,
                      // Hue says which category; the tint only reinforces the area.
                      backgroundColor: `color-mix(in srgb, ${colorOf(r.item.key)} ${Math.round(30 + (r.item.value / max) * 25)}%, var(--background))`,
                    }}
                  >
                    {big && (
                      <span className="flex flex-col leading-tight">
                        <span className="truncate text-xs font-medium">{r.item.name}</span>
                        <span className="truncate text-xs font-semibold tabular-nums">
                          {money(r.item.value)}
                        </span>
                        <span className="truncate text-[11px] tabular-nums">
                          {formatNumber(r.item.share * 100, locale, { digits: 0 })}%
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <ul
              tabIndex={0}
              aria-label={t("expenses.treemap.list")}
              className="grid max-h-48 gap-x-6 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3"
            >
              {nodes.map((n) => (
                <li key={n.key} className="border-b border-border/60 text-xs">
                  <button
                    type="button"
                    aria-pressed={!n.hidden}
                    title={t("charts.toggle")}
                    onClick={() => toggle(level + n.key)}
                    className={cn(
                      "flex min-h-6 w-full cursor-pointer items-center justify-between gap-2 py-1 text-left hover:bg-accent",
                      n.hidden && "text-muted-foreground line-through",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        aria-hidden
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: n.hidden ? "transparent" : colorOf(n.key) }}
                      />
                      <span className="truncate">{n.name || t("expenses.treemap.unnamed")}</span>
                    </span>
                    <span className="flex shrink-0 gap-2 tabular-nums">
                      <span className="font-semibold">{money(n.value)}</span>
                      <Change pct={n.changePct} className="w-14 text-right text-muted-foreground" />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
};
