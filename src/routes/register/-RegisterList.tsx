import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { DateTime } from "luxon";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  isCreditNormal,
  sideTone,
  type RegisterAccount,
  type RegisterRow,
} from "@/common/register";
import { formatCurrency } from "@/common/utils";
import { cn } from "@/lib/utils";
import { monthLabel, Reconciled, TONE, TYPE_DOT } from "./-registerShared";

interface Props {
  rows: RegisterRow[];
  accountType: string;
  accountMap: Map<string, RegisterAccount>;
  monthSubs: Map<string, { debit: number; credit: number }>;
  locale: string;
  isOpen: (r: RegisterRow) => boolean;
  onToggle: (id: string) => void;
  onOpenAccount: (id: string) => void;
}

type ItemProps = Omit<Props, "rows" | "monthSubs" | "isOpen"> & {
  r: RegisterRow;
  open: boolean;
  /** Net change of the month this row opens. */
  monthNet?: number;
};

const leaf = (path: string) => path.slice(path.lastIndexOf(":") + 1);

const SplitList = ({ r, accountType, accountMap, locale, onOpenAccount }: ItemProps) => (
  <div className="flex flex-col gap-2 border-l-4 border-primary/50 bg-muted/30 px-3 py-2 text-sm">
    {r.notes && <p className="italic text-muted-foreground">{r.notes}</p>}
    <ul className="flex flex-col gap-1.5">
      {r.splits.map((s) => {
        const type = accountMap.get(s.accountId)?.accountType ?? accountType;
        return (
          <li key={s.splitId} className="flex items-start justify-between gap-3">
            <button
              type="button"
              disabled={s.isThis}
              onClick={() => onOpenAccount(s.accountId)}
              className="flex min-w-0 items-start gap-2 text-left"
            >
              <span
                aria-hidden
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  TYPE_DOT[type] ?? "bg-slate-400",
                )}
              />
              <span className="min-w-0 break-words">
                <span className={cn(s.isThis ? "font-semibold" : "underline decoration-border")}>
                  {s.accountPath}
                </span>
                {(s.memo || s.action) && (
                  <span className="block text-xs text-muted-foreground">
                    {[s.action, s.memo].filter(Boolean).join(" · ")}
                  </span>
                )}
              </span>
            </button>
            <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
              <Reconciled flag={s.reconciled} />
              {formatCurrency(s.debit - s.credit, locale)}
            </span>
          </li>
        );
      })}
    </ul>
  </div>
);

const Item = (props: ItemProps) => {
  const { r, open, monthNet, accountType, locale, onToggle } = props;
  const { t } = useTranslation();
  const change = isCreditNormal(accountType) ? -r.value : r.value;
  return (
    <>
      {monthNet !== undefined && (
        <div className="flex justify-between border-t border-border bg-primary/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-primary">
          <span>{monthLabel(r.date, locale)}</span>
          <span className="tabular-nums">{formatCurrency(monthNet, locale)}</span>
        </div>
      )}
      <button
        type="button"
        data-split={r.splitId}
        aria-expanded={open}
        onClick={() => onToggle(r.splitId)}
        className={cn(
          "flex w-full flex-col gap-0.5 border-t border-border/70 px-3 py-2.5 text-left",
          r.unbalanced && "bg-red-50 dark:bg-red-950/30",
        )}
      >
        <span className="flex w-full items-baseline justify-between gap-3">
          <span className="min-w-0 truncate font-semibold">{r.description}</span>
          <span
            data-testid="register-amount"
            className={cn(
              "shrink-0 text-base font-semibold tabular-nums",
              TONE[sideTone(accountType, r.value > 0 ? "left" : "right")],
            )}
          >
            {formatCurrency(change, locale)}
          </span>
        </span>
        <span className="flex w-full items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 tabular-nums">
              {DateTime.fromISO(r.date).setLocale(locale).toFormat("d LLL")}
            </span>
            <span className="truncate">
              {r.isSplit
                ? `${t("register.splitTransaction")} · ${r.splits.length}`
                : leaf(r.transfers[0] ?? "")}
            </span>
            <Reconciled flag={r.reconciled} />
            {r.unbalanced && (
              <span className="rounded bg-red-600 px-1 text-[10px] font-bold uppercase text-white">
                {t("register.unbalanced")}
              </span>
            )}
          </span>
          <span className={cn("shrink-0 tabular-nums", r.balance < 0 && "text-red-600")}>
            {t("register.balance")} {formatCurrency(r.balance, locale)}
          </span>
        </span>
      </button>
      {open && <SplitList {...props} />}
    </>
  );
};

/** The register on a phone: two lines per entry, scrolling with the page. */
export const RegisterList = (props: Props) => {
  // The virtualiser is one mutable object: memoised by the React Compiler, rows would keep their
  // estimated positions after being measured.
  // The lint rule calls the directive unused, but without it the rows overlap.
  // eslint-disable-next-line react-compiler/react-compiler
  "use no memo";
  const { rows, monthSubs, isOpen, accountType } = props;
  const { t } = useTranslation();
  const list = useRef<HTMLDivElement>(null);
  // Where the list starts on the page; it moves when the filters above it change height.
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    const measure = () => {
      if (list.current) setOffset(list.current.getBoundingClientRect().top + window.scrollY);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => 60,
    overscan: 10,
    scrollMargin: offset,
    getItemKey: (i) => rows[i].splitId,
  });

  return (
    <div
      ref={list}
      data-testid="register-list"
      className="overflow-hidden rounded-lg border border-border bg-card shadow-sm"
    >
      {rows.length === 0 && (
        <p className="px-3 py-8 text-center text-muted-foreground">{t("register.empty")}</p>
      )}
      <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((v) => {
          const r = rows[v.index];
          const month = r.date.slice(0, 7);
          const sub =
            v.index === 0 || rows[v.index - 1].date.slice(0, 7) !== month
              ? monthSubs.get(month)
              : undefined;
          return (
            <div
              key={v.key}
              ref={virtualizer.measureElement}
              data-index={v.index}
              className="absolute inset-x-0 top-0"
              style={{ transform: `translateY(${v.start - offset}px)` }}
            >
              <Item
                {...props}
                r={r}
                open={isOpen(r)}
                monthNet={sub && (isCreditNormal(accountType) ? -1 : 1) * (sub.debit - sub.credit)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
