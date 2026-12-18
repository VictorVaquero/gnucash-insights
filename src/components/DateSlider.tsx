import { Slider } from "@/components/ui/slider"; // uses your custom Slider
import { useLocale } from "@/hooks/useLocale";
import type { DateRange } from "@/types/domain";
import { DateTime } from "luxon";
import { useCallback, useMemo, useState } from "react";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

interface DateRangeSliderProps {
  min: string; // absolute lower bound, e.g. "2023-09-01"
  max: string; // absolute upper bound, e.g. "2026-07-01"
  value: DateRange;
  onChange: (range: DateRange) => void;
  /** Report the range only when the finger lifts, so charts do not redraw while dragging. */
  commitOnRelease?: boolean;
}

export function DateRangeSlider(props: DateRangeSliderProps) {
  const { min, max, value, onChange, commitOnRelease } = props;
  const { locale } = useLocale();
  const minMs = DateTime.fromISO(min).startOf("day").toMillis();
  const maxMs = DateTime.fromISO(max).startOf("day").toMillis();
  const [draft, setDraft] = useState<number[] | null>(null);
  const fromMs = value.from.startOf("day").toMillis();
  const toMs = value.to.startOf("day").toMillis();
  const committed = useMemo(() => [fromMs, toMs], [fromMs, toMs]);
  const sliderValue = draft ?? committed;
  const emit = useCallback(
    ([from, to]: number[]) =>
      onChange({ from: DateTime.fromMillis(from), to: DateTime.fromMillis(to) }),
    [onChange],
  );
  const handleCommit = useCallback(
    (range: number[]) => {
      setDraft(null);
      emit(range);
    },
    [emit],
  );
  const month = (ms: number) => DateTime.fromMillis(ms).setLocale(locale).toFormat("MMM yyyy");

  return (
    <div className="w-full flex flex-col gap-2 p-1">
      <Slider
        value={sliderValue}
        min={minMs}
        max={maxMs}
        step={ONE_DAY_MS}
        onValueChange={commitOnRelease ? setDraft : emit}
        onValueCommit={commitOnRelease ? handleCommit : undefined}
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
        <span>{month(sliderValue[0])}</span>
        <span>{month(sliderValue[1])}</span>
      </div>
    </div>
  );
}
