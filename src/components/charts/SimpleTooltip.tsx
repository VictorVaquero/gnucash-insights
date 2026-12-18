import type { ReactNode } from "react";

import { TooltipTable } from "@/components/charts/TooltipTable";

interface Entry {
  name?: string | number;
  value?: number | string;
  color?: string;
}

/**
 * Theme-aware tooltip body for recharts' `<Tooltip content={...}>`. Pass `format` to render
 * each value (currency, percent...). Entries with a zero value are skipped unless `keepZero`.
 * Rows go from largest to smallest unless `sorted={false}`, which keeps the chart's series order
 * (right for a few fixed series, such as a rate and its average, that should not swap places).
 */
export const SimpleTooltip = (props: {
  active?: boolean;
  label?: ReactNode;
  payload?: readonly Entry[];
  format: (value: number) => string;
  keepZero?: boolean;
  sorted?: boolean;
  total?: boolean;
}) => {
  const { active, label, payload, format, keepZero, total, sorted = true } = props;
  if (!active || !payload?.length) return null;
  const shown = payload.filter((p) => keepZero || Number(p.value) !== 0);
  const entries = sorted
    ? [...shown].sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0))
    : shown;
  if (entries.length === 0) return null;
  const sum = entries.reduce((acc, p) => acc + Number(p.value ?? 0), 0);
  return (
    <TooltipTable
      title={label}
      rows={entries.map((p) => ({
        key: String(p.name),
        name: p.name,
        value: format(Number(p.value ?? 0)),
        color: p.color,
      }))}
      total={total && entries.length > 1 ? format(sum) : undefined}
    />
  );
};
