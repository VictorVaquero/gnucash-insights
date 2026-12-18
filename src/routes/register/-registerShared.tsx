import { DateTime } from "luxon";

import type { Tone } from "@/common/register";
import { cn } from "@/lib/utils";

/** Pieces the register table (desktop) and the register list (phones) draw the same way. */
export const TONE: Record<Tone, string> = {
  good: "text-emerald-700 dark:text-emerald-400",
  bad: "text-red-700 dark:text-red-400",
  neutral: "text-foreground",
};

export const TYPE_DOT: Record<string, string> = {
  INCOME: "bg-emerald-500",
  EXPENSE: "bg-red-500",
  BANK: "bg-sky-500",
  CASH: "bg-sky-500",
  ASSET: "bg-sky-500",
  STOCK: "bg-violet-500",
  MUTUAL: "bg-violet-500",
  LIABILITY: "bg-amber-500",
  CREDIT: "bg-amber-500",
  PAYABLE: "bg-amber-500",
  RECEIVABLE: "bg-teal-500",
  EQUITY: "bg-slate-400",
};

export const monthLabel = (date: string, locale: string) =>
  DateTime.fromISO(date).setLocale(locale).toFormat("LLLL yyyy");

export const Reconciled = ({ flag }: { flag: string }) =>
  flag === "n" || !flag ? null : (
    <span
      className={cn(
        "inline-flex size-5 items-center justify-center rounded-full text-[11px] font-bold",
        flag === "y"
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
          : "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
      )}
    >
      {flag === "y" ? "✓" : flag.toUpperCase()}
    </span>
  );
