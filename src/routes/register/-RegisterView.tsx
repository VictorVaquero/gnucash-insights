import {
  faArrowDownWideShort,
  faArrowUpWideShort,
  faDownload,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useVirtualizer } from "@tanstack/react-virtual";
import { DateTime } from "luxon";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
  buildRegister,
  columnKeys,
  registerCsv,
  registerMatcher,
  registerTotals,
  sideTone,
  type RegisterAccount,
  type RegisterRow,
  type RegisterSplit,
} from "@/common/register";
import { formatCurrency, useIsCompactViewport, useIsNarrowViewport } from "@/common/utils";
import { ActiveChip, FilterSheet } from "@/components/FilterSheet";
import { SearchChips, SearchFilters } from "@/components/SearchFilters";
import { queryChips } from "@/common/search";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Card, CardContent } from "@/components/ui/card";
import { useLocale } from "@/hooks/useLocale";
import { cn } from "@/lib/utils";
import { RegisterList } from "./-RegisterList";
import { monthLabel, Reconciled, TONE, TYPE_DOT } from "./-registerShared";

const inputCls =
  "h-8 rounded border border-border bg-background px-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-ring";
const btnCls =
  "inline-flex h-8 items-center gap-1.5 rounded border border-border px-2.5 text-sm hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent";

const dayLabel = (date: string, locale: string) =>
  DateTime.fromISO(date).setLocale(locale).toFormat("dd LLL yyyy");

/** Account path with the leaf name emphasised and a dot coloured by account type. */
const AccountLabel = (props: {
  path: string | undefined;
  type: string | undefined;
  id: string | undefined;
  onGo: (id: string, opts?: { newTab?: boolean }) => void;
}) => {
  const path = props.path ?? "";
  const cut = path.lastIndexOf(":");
  const parent = cut >= 0 ? path.slice(0, cut + 1) : "";
  const leaf = cut >= 0 ? path.slice(cut + 1) : path;
  return (
    <span className="inline-flex items-baseline gap-2">
      <span
        aria-hidden
        className={cn(
          "inline-block size-2 shrink-0 translate-y-px rounded-full",
          TYPE_DOT[props.type ?? ""] ?? "bg-slate-400",
        )}
      />
      <TransferLink
        id={props.id}
        label={
          <>
            <span className="text-xs text-muted-foreground">{parent}</span>
            <span className="font-medium text-foreground">{leaf}</span>
          </>
        }
        onGo={props.onGo}
      />
    </span>
  );
};

const TransferLink = (props: {
  id: string | undefined;
  label: ReactNode;
  onGo: (id: string, opts?: { newTab?: boolean }) => void;
}) => {
  const { t } = useTranslation();
  return props.id ? (
    <button
      type="button"
      className="text-left hover:underline"
      title={t("register.openAccountHint")}
      onClick={(e) => {
        e.stopPropagation();
        props.onGo(props.id as string, { newTab: e.ctrlKey || e.metaKey || e.shiftKey });
      }}
      onAuxClick={(e) => {
        if (e.button === 1) {
          e.preventDefault();
          e.stopPropagation();
          props.onGo(props.id as string, { newTab: true });
        }
      }}
    >
      {props.label}
    </button>
  ) : (
    <>{props.label}</>
  );
};

export type ViewMode = "simple" | "detailed";

/** Everything the user can tweak on one register tab. */
export interface RegisterViewState {
  mode: ViewMode;
  newestFirst: boolean;
  query: string;
  from: string;
  to: string;
  expanded: string[];
  /** "all" | "unreconciled" | "reconciled" */
  recon: ReconFilter;
}

export type ReconFilter = "all" | "unreconciled" | "reconciled";

export const initialRegisterState: RegisterViewState = {
  mode: "simple",
  newestFirst: true,
  query: "",
  from: "",
  to: "",
  expanded: [],
  recon: "all",
};

interface RegisterViewProps {
  splits: RegisterSplit[];
  accounts: RegisterAccount[];
  accountId: string;
  state: RegisterViewState;
  onState: (patch: Partial<RegisterViewState>) => void;
  /** Open another account (normally in this tab; `newTab` keeps this one open). */
  onOpenAccount: (id: string, opts?: { newTab?: boolean }) => void;
}

const presetRange = (id: "month" | "3m" | "year" | "1y"): { from: string; to: string } => {
  const now = DateTime.now();
  const iso = (d: DateTime) => d.toISODate() ?? "";
  switch (id) {
    case "month":
      return { from: iso(now.startOf("month")), to: iso(now.endOf("month")) };
    case "3m":
      return { from: iso(now.minus({ months: 3 })), to: iso(now) };
    case "year":
      return { from: iso(now.startOf("year")), to: iso(now.endOf("year")) };
    default:
      return { from: iso(now.minus({ years: 1 })), to: iso(now) };
  }
};

const Spacer = ({ height }: { height: number }) => (
  <tbody aria-hidden>
    <tr style={{ height }}>
      <td colSpan={8} className="p-0" />
    </tr>
  </tbody>
);

const RegisterRowGroup = memo(function RegisterRowGroup(props: {
  r: RegisterRow;
  /** Position in the list and the virtualiser's measuring ref. */
  index: number;
  measure: (el: HTMLElement | null) => void;
  newMonth: boolean;
  /** Totals of the month this row opens (only passed with `newMonth`). */
  sub?: { debit: number; credit: number };
  /** Keyboard cursor (j/k) is on this row. */
  cursor: boolean;
  odd: boolean;
  mode: ViewMode;
  open: boolean;
  accountType: string;
  accountMap: Map<string, RegisterAccount>;
  locale: string;
  onToggle: (id: string) => void;
  onOpenAccount: (id: string, opts?: { newTab?: boolean }) => void;
}) {
  const {
    r,
    index,
    measure,
    newMonth,
    sub,
    cursor,
    odd,
    mode,
    open,
    accountType,
    accountMap,
    locale,
    onToggle,
    onOpenAccount,
  } = props;
  const { t } = useTranslation();
  const money = (v: number) => (v ? formatCurrency(v, locale) : "");
  const typeOf = (id: string | undefined) => accountMap.get(id ?? "")?.accountType;
  const other = r.splits.find((x) => !x.isThis);
  return (
    <tbody ref={measure} data-index={index}>
      {newMonth && (
        <tr className="bg-primary/10">
          <td
            colSpan={5}
            className="border-t border-border px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-primary"
          >
            {monthLabel(r.date, locale)}
          </td>
          <td className="border-t border-border px-3 py-1.5 text-right text-xs font-semibold tabular-nums text-foreground/70">
            {sub ? money(sub.debit) : ""}
          </td>
          <td className="border-t border-border px-3 py-1.5 text-right text-xs font-semibold tabular-nums text-foreground/70">
            {sub ? money(sub.credit) : ""}
          </td>
          <td className="border-t border-border" />
        </tr>
      )}
      <tr
        data-split={r.splitId}
        className={cn(
          "border-t border-border/70 align-top hover:bg-accent/60",
          odd && "bg-muted/40",
          mode === "simple" && "cursor-pointer",
          open && "border-b-0",
          cursor && "outline outline-2 -outline-offset-2 outline-primary",
          r.unbalanced && "bg-red-50 dark:bg-red-950/30",
        )}
        onClick={mode === "simple" ? () => onToggle(r.splitId) : undefined}
      >
        <td className="whitespace-nowrap px-3 py-2.5 font-medium tabular-nums">
          {dayLabel(r.date, locale)}
        </td>
        <td className="px-2 py-2.5 text-muted-foreground">{r.num}</td>
        <td className="px-3 py-2.5">
          <span className="font-semibold text-foreground">{r.description}</span>
          {r.unbalanced && (
            <span className="ml-2 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
              {t("register.unbalanced")}
            </span>
          )}
        </td>
        <td className="px-3 py-2.5">
          {r.isSplit ? (
            <span className="rounded bg-muted px-1.5 py-0.5 text-sm italic text-foreground/80">
              {t("register.splitTransaction")} · {r.splits.length}
            </span>
          ) : (
            <AccountLabel
              path={r.transfers[0]}
              type={typeOf(other?.accountId)}
              id={other?.accountId}
              onGo={onOpenAccount}
            />
          )}
        </td>
        <td className="px-2 py-2.5 text-center">
          <Reconciled flag={r.reconciled} />
        </td>
        <td
          className={cn(
            "whitespace-nowrap px-3 py-2.5 text-right text-base font-semibold tabular-nums",
            TONE[sideTone(accountType, "left")],
          )}
        >
          {money(r.debit)}
        </td>
        <td
          className={cn(
            "whitespace-nowrap px-3 py-2.5 text-right text-base font-semibold tabular-nums",
            TONE[sideTone(accountType, "right")],
          )}
        >
          {money(r.credit)}
        </td>
        <td
          className={cn(
            "whitespace-nowrap px-3 py-2.5 text-right font-medium tabular-nums",
            r.balance < 0 ? "text-red-600 dark:text-red-400" : "text-foreground",
          )}
        >
          {formatCurrency(r.balance, locale)}
        </td>
      </tr>
      {open && (
        <tr className="bg-muted/30 text-sm">
          <td className="border-l-4 border-primary/50" />
          <td />
          <td colSpan={6} className="px-3 py-1.5 pl-6 text-muted-foreground">
            {r.notes && <span className="italic">{r.notes}</span>}
            <span className="ml-3 font-mono text-[11px]">{r.transactionId}</span>
          </td>
        </tr>
      )}
      {open &&
        r.splits.map((s) => (
          <tr key={s.splitId} className={cn("text-sm", s.isThis ? "bg-primary/10" : "bg-muted/30")}>
            <td className="border-l-4 border-primary/50" />
            <td className="px-2 py-1.5 text-muted-foreground">{s.action}</td>
            <td className="px-3 py-1.5 pl-6 italic text-muted-foreground">{s.memo}</td>
            <td className="px-3 py-1.5">
              {s.isThis ? (
                <span className="font-semibold text-foreground">{s.accountPath}</span>
              ) : (
                <AccountLabel
                  path={s.accountPath}
                  type={typeOf(s.accountId)}
                  id={s.accountId}
                  onGo={onOpenAccount}
                />
              )}
            </td>
            <td className="px-2 py-1.5 text-center">
              <Reconciled flag={s.reconciled} />
            </td>
            <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-foreground/80">
              {money(s.debit)}
            </td>
            <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums text-foreground/80">
              {money(s.credit)}
            </td>
            <td />
          </tr>
        ))}
    </tbody>
  );
});

/** A GnuCash-style account register: basic ledger or transaction journal, one account. */
export const RegisterView = ({
  splits,
  accounts,
  accountId,
  state,
  onState,
  onOpenAccount,
}: RegisterViewProps) => {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const isNarrowViewport = useIsNarrowViewport();
  const isCompactViewport = useIsCompactViewport();
  const { mode, newestFirst, query, from, to, recon } = state;
  const expanded = useMemo(() => new Set(state.expanded), [state.expanded]);

  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const account = accountMap.get(accountId);

  const register = useMemo(
    () => buildRegister(splits, accountId, accountMap),
    [splits, accountId, accountMap],
  );
  const rows = useMemo(() => {
    const matches = registerMatcher(query);
    const type = account?.accountType ?? "";
    const filtered = register.filter(
      (r) =>
        (!from || r.date >= from) &&
        (!to || r.date <= to) &&
        (recon === "all" || (recon === "reconciled") === (r.reconciled === "y")) &&
        matches(r, type),
    );
    return newestFirst ? [...filtered].reverse() : filtered;
  }, [register, query, from, to, newestFirst, recon, account]);
  const totals = useMemo(() => registerTotals(rows), [rows]);
  const monthSubs = useMemo(() => {
    const m = new Map<string, { debit: number; credit: number }>();
    for (const r of rows) {
      const k = r.date.slice(0, 7);
      const cur = m.get(k) ?? { debit: 0, credit: 0 };
      cur.debit += r.debit;
      cur.credit += r.credit;
      m.set(k, cur);
    }
    return m;
  }, [rows]);
  // Balance carried into the filtered range: the running balance just before its first day.
  const opening = useMemo(() => {
    if (!from) return null;
    let bal = 0;
    for (const r of register) {
      if (r.date >= from) break;
      bal = r.balance;
    }
    return bal;
  }, [register, from]);
  const exportCsv = () => {
    const blob = new Blob([registerCsv([...rows].sort((a, b) => a.date.localeCompare(b.date)))], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `register-${(account?.name ?? "account").replace(/\W+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Virtualised list: only the rows near the viewport exist in the DOM, however many there
  // are. Each row group is measured (an opened transaction is taller), and two spacer
  // bodies stand in for the rows above and below.
  const scroller = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => 48,
    overscan: 12,
    getItemKey: (i) => rows[i].splitId,
  });
  const items = virtualizer.getVirtualItems();
  const padTop = items.length ? items[0].start : 0;
  const padBottom = items.length ? virtualizer.getTotalSize() - items[items.length - 1].end : 0;

  const [leftKey, rightKey] = columnKeys(account?.accountType ?? "");
  // Balance after the last filtered entry (not the whole book) so it matches the range shown.
  const lastRow = newestFirst ? rows[0] : rows[rows.length - 1];
  const endBalance = lastRow?.balance ?? 0;
  const setFilter = (patch: Partial<RegisterViewState>) => onState(patch);
  // Stable toggle so memoised row groups are not re-rendered when only another row changes.
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);
  const onToggle = useCallback(
    (id: string) => {
      const cur = latest.current.expanded;
      onState({ expanded: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
    },
    [onState],
  );
  // Keyboard: j/k move a row cursor, Enter opens/closes it, "/" jumps to the search box.
  // "[" and "]" (switching tabs) are handled one level up, where the tabs live.
  const [cursorId, setCursorId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable)) return;
      if (e.key === "/") {
        e.preventDefault();
        document.getElementById("register-search-value")?.focus();
      } else if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        const at = rows.findIndex((r) => r.splitId === cursorId);
        const next = e.key === "j" ? Math.min(rows.length - 1, at + 1) : Math.max(0, at - 1);
        const target = rows[next];
        if (!target) return;
        setCursorId(target.splitId);
        // The row may be outside the rendered window: scroll it in, then trim to the edge.
        virtualizer.scrollToIndex(next, { align: "auto" });
        requestAnimationFrame(() =>
          rootRef.current
            ?.querySelector(`[data-split="${CSS.escape(target.splitId)}"]`)
            ?.scrollIntoView({ block: "nearest" }),
        );
      } else if (e.key === "Enter" && cursorId) {
        e.preventDefault();
        onToggle(cursorId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, cursorId, onToggle, virtualizer]);

  const filtersActive = Boolean(query || from || to || recon !== "all");

  const showSplits = (r: RegisterRow) => mode === "detailed" || expanded.has(r.splitId);

  const csvButton = (
    <button type="button" className="inline-flex items-center gap-1 underline" onClick={exportCsv}>
      <FontAwesomeIcon icon={faDownload} />
      {t("register.exportCsv")}
    </button>
  );
  const controls = (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          label={t("register.view")}
          value={mode}
          onChange={(m) => onState({ mode: m })}
          options={[
            { value: "simple", label: t("register.simple") },
            { value: "detailed", label: t("register.detailed") },
          ]}
        />
        <button
          type="button"
          className={btnCls}
          onClick={() => onState({ newestFirst: !newestFirst })}
        >
          <FontAwesomeIcon icon={newestFirst ? faArrowDownWideShort : faArrowUpWideShort} />
          {newestFirst ? t("register.newestFirst") : t("register.oldestFirst")}
        </button>
        <SegmentedControl
          label={t("register.reconFilter")}
          value={recon}
          onChange={(v) => setFilter({ recon: v })}
          options={[
            { value: "all", label: t("register.recon.all") },
            { value: "unreconciled", label: t("register.recon.unreconciled") },
            { value: "reconciled", label: t("register.recon.reconciled") },
          ]}
        />
      </div>
      <SearchFilters
        idPrefix="register-search"
        value={query}
        onChange={(q) => setFilter({ query: q })}
      />
      <div className="flex flex-wrap items-center gap-2">
        {(["month", "3m", "year", "1y"] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={btnCls}
            onClick={() => setFilter(presetRange(id))}
          >
            {t(`register.preset.${id}`)}
          </button>
        ))}
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          {t("register.from")}
          <input
            type="date"
            className={inputCls}
            value={from}
            onChange={(e) => setFilter({ from: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-1 text-xs text-muted-foreground">
          {t("register.to")}
          <input
            type="date"
            className={inputCls}
            value={to}
            onChange={(e) => setFilter({ to: e.target.value })}
          />
        </label>
        {filtersActive && (
          <button
            type="button"
            className="text-xs underline text-muted-foreground"
            onClick={() => setFilter({ query: "", from: "", to: "", recon: "all" })}
          >
            {t("register.resetFilters")}
          </button>
        )}
      </div>
    </>
  );
  const summaryLine = (
    <p className="text-xs text-muted-foreground">
      <span className="mr-2 inline-flex gap-2">
        {mode === "simple" && (
          <button
            type="button"
            className="-my-1 py-1 underline"
            onClick={() =>
              onState({
                expanded: expanded.size ? [] : rows.map((r) => r.splitId),
              })
            }
          >
            {expanded.size ? t("register.collapseAll") : t("register.expandAll")}
          </button>
        )}
        {!isNarrowViewport && csvButton}
      </span>
      {t("register.summary", {
        count: rows.length,
        total: register.length,
        type: account ? t(`accountTypes.${account.accountType}`, account.accountType) : "",
      })}{" "}
      · {t(`register.cols.${leftKey}`)}: {formatCurrency(totals.debit, locale)} ·{" "}
      {t(`register.cols.${rightKey}`)}: {formatCurrency(totals.credit, locale)} ·{" "}
      {opening !== null && (
        <>
          {t("register.opening")}:{" "}
          <span className="font-medium tabular-nums">{formatCurrency(opening, locale)}</span>
          {" · "}
        </>
      )}
      {t("register.balance")}:{" "}
      <span className={cn("font-medium tabular-nums", endBalance < 0 && "text-red-600")}>
        {formatCurrency(endBalance, locale)}
      </span>
    </p>
  );
  const activeCount = queryChips(query).length + (from || to ? 1 : 0) + (recon !== "all" ? 1 : 0);

  return (
    <div ref={rootRef} className="flex flex-col gap-3">
      {isNarrowViewport ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <FilterSheet count={activeCount}>
              {controls}
              <p className="text-sm">{csvButton}</p>
            </FilterSheet>
            {(from || to) && (
              <ActiveChip
                label={`${from || "…"} – ${to || "…"}`}
                onRemove={() => setFilter({ from: "", to: "" })}
              />
            )}
            {recon !== "all" && (
              <ActiveChip
                label={t(`register.recon.${recon}`)}
                onRemove={() => setFilter({ recon: "all" })}
              />
            )}
          </div>
          <SearchChips value={query} onChange={(q) => setFilter({ query: q })} />
          {summaryLine}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-4">
            {controls}
            {summaryLine}
          </CardContent>
        </Card>
      )}

      {isCompactViewport ? (
        <RegisterList
          rows={rows}
          accountType={account?.accountType ?? ""}
          accountMap={accountMap}
          monthSubs={monthSubs}
          locale={locale}
          isOpen={showSplits}
          onToggle={onToggle}
          onOpenAccount={onOpenAccount}
        />
      ) : (
        <div
          ref={scroller}
          className="max-h-[78vh] overflow-auto rounded-lg border border-border bg-card shadow-sm"
        >
          <table
            className="w-full min-w-[54rem] table-fixed border-collapse text-[15px]"
            data-testid="register-table"
          >
            <colgroup>
              <col className="w-28 xl:w-32" />
              <col className="w-12 xl:w-16" />
              <col />
              <col className="w-[14rem] xl:w-[20rem]" />
              <col className="w-10 xl:w-12" />
              <col className="w-28 xl:w-32" />
              <col className="w-28 xl:w-32" />
              <col className="w-28 xl:w-36" />
            </colgroup>
            <thead className="sticky top-0 z-10 bg-muted text-xs font-semibold uppercase tracking-wide text-foreground/70 shadow-[0_1px_0_var(--color-border)]">
              <tr>
                <th className="px-3 py-2.5 text-left">{t("register.date")}</th>
                <th className="px-2 py-2.5 text-left">{t("register.num")}</th>
                <th className="px-3 py-2.5 text-left">{t("register.description")}</th>
                <th className="px-3 py-2.5 text-left">{t("register.transfer")}</th>
                <th className="px-2 py-2.5 text-center">R</th>
                <th className="px-3 py-2.5 text-right">{t(`register.cols.${leftKey}`)}</th>
                <th className="px-3 py-2.5 text-right">{t(`register.cols.${rightKey}`)}</th>
                <th className="px-3 py-2.5 text-right">{t("register.balance")}</th>
              </tr>
            </thead>
            {rows.length === 0 && (
              <tbody>
                <tr>
                  <td colSpan={8} className="px-2 py-8 text-center text-muted-foreground">
                    {t("register.empty")}
                  </td>
                </tr>
              </tbody>
            )}
            {padTop > 0 && <Spacer height={padTop} />}
            {items.map((item) => {
              const i = item.index;
              const r = rows[i];
              const month = r.date.slice(0, 7);
              const newMonth = i === 0 || rows[i - 1].date.slice(0, 7) !== month;
              return (
                <RegisterRowGroup
                  key={r.splitId}
                  index={i}
                  measure={virtualizer.measureElement}
                  r={r}
                  newMonth={newMonth}
                  sub={newMonth ? monthSubs.get(month) : undefined}
                  cursor={cursorId === r.splitId}
                  odd={i % 2 === 1}
                  mode={mode}
                  open={showSplits(r)}
                  accountType={account?.accountType ?? ""}
                  accountMap={accountMap}
                  locale={locale}
                  onToggle={onToggle}
                  onOpenAccount={onOpenAccount}
                />
              );
            })}
            {padBottom > 0 && <Spacer height={padBottom} />}
          </table>
        </div>
      )}
    </div>
  );
};
