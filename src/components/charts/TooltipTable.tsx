import type { ReactNode } from "react";

export interface TooltipRow {
  key: string;
  name: ReactNode;
  value: ReactNode;
  color?: string;
  /** Extra classes for the value, e.g. to colour a gain or a loss. */
  valueClassName?: string;
}

const Row = ({ name, value, color, valueClassName }: Omit<TooltipRow, "key">) => (
  <>
    <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: color }} />
    <span className="text-left">{name}</span>
    <span className={`text-right tabular-nums whitespace-nowrap ${valueClassName ?? ""}`}>
      {value}
    </span>
  </>
);

/** Tooltip body: names start on the same edge and values line up in one right-aligned column. */
export const TooltipTable = ({
  title,
  rows,
  total,
}: {
  title?: ReactNode;
  rows: TooltipRow[];
  total?: ReactNode;
}) => (
  <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
    {title != null && <p className="mb-1 font-medium">{title}</p>}
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-0.5">
      {rows.map(({ key, ...row }) => (
        <Row key={key} {...row} />
      ))}
      {total != null && (
        <>
          <span className="col-span-3 border-t border-border" />
          <Row name="Σ" value={total} valueClassName="font-medium" />
        </>
      )}
    </div>
  </div>
);
