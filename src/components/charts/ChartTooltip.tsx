import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";

import { useIsNarrowViewport, useIsTouchDevice } from "@/common/utils.ts";

interface Pinned<TPayload, TLabel> {
  payload: TPayload;
  label: TLabel;
}

interface ChartTooltipProps<TPayload, TLabel> {
  active?: boolean;
  payload: TPayload;
  label?: TLabel;
  children: (content: Pinned<TPayload, TLabel | undefined>) => React.ReactNode;
}

// Only one tooltip stays pinned at a time, across every chart.
let dismissPinned: (() => void) | null = null;

/** Names the active point: pies have no axis label, so the first entry's name counts too. */
const pointKey = (label: unknown, payload: readonly unknown[] | undefined) =>
  `${String(label)}|${String((payload?.[0] as { name?: unknown } | undefined)?.name)}`;

/**
 * Shared `Tooltip` `content` renderer for every migrated chart (chart-component-contract's
 * Touch interaction section). On touch devices, the last active point stays pinned after
 * the finger lifts, until a different point is tapped or the dismiss control is used; on
 * narrow viewports the pinned content renders as a bottom sheet instead of following the
 * touch position.
 */
export function ChartTooltip<TPayload extends readonly unknown[], TLabel = unknown>({
  active,
  payload,
  label,
  children,
}: ChartTooltipProps<TPayload, TLabel>) {
  const { t } = useTranslation();
  const isTouch = useIsTouchDevice();
  const isNarrow = useIsNarrowViewport();
  const [pinned, setPinned] = useState<Pinned<TPayload, TLabel | undefined> | null>(null);
  const [prevIsTouch, setPrevIsTouch] = useState(isTouch);
  const [taps, setTaps] = useState(0);
  const hasLiveData = Boolean(active && payload && payload.length > 0);
  const key = pointKey(label, payload);
  // Recharts keeps `active`/`payload` truthy after a touch lifts (no touchend/leave clears
  // it), so an explicit dismiss must be remembered per point -- otherwise the pin effect
  // below would immediately re-latch onto the still-active point on the next render.
  const dismissedKeyRef = useRef<string | null>(null);
  // Sits where Recharts renders the tooltip, so it can tell which chart is its own.
  const anchorRef = useRef<HTMLSpanElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // `payload` is a fresh array from Recharts on every render, so it's read via a ref (kept in
  // sync every render) rather than closed over directly -- closing over it would pull it into
  // the effect below's dependency array, making that effect re-run (and re-pin) on every
  // render instead of only when the active point actually changes.
  const latestRef = useRef({ payload, label, key });
  useEffect(() => {
    latestRef.current = { payload, label, key };
  });

  useEffect(() => {
    if (isTouch && hasLiveData && key !== dismissedKeyRef.current) {
      const latest = latestRef.current;
      setPinned({ payload: latest.payload, label: latest.label });
    }
  }, [isTouch, hasLiveData, key, taps]);

  const dismiss = useCallback(() => {
    dismissedKeyRef.current = latestRef.current.key;
    setPinned(null);
  }, []);

  const ownChart = () =>
    anchorRef.current?.closest(".recharts-wrapper") ?? anchorRef.current?.parentElement;

  // A tap on the chart brings back a dismissed tooltip, also for the same point.
  useEffect(() => {
    if (!isTouch) return;
    const chart = ownChart();
    const onClick = () => {
      dismissedKeyRef.current = null;
      setTaps((n) => n + 1);
    };
    chart?.addEventListener("click", onClick);
    return () => chart?.removeEventListener("click", onClick);
  }, [isTouch]);

  // While pinned: close any other chart's tooltip, and close on a touch anywhere else
  // (which includes the start of a page scroll).
  const isPinned = pinned !== null;
  useEffect(() => {
    if (!isPinned) return;
    if (dismissPinned !== dismiss) dismissPinned?.();
    dismissPinned = dismiss;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (ownChart()?.contains(target) || boxRef.current?.contains(target)) return;
      dismiss();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      if (dismissPinned === dismiss) dismissPinned = null;
    };
  }, [isPinned, dismiss]);

  // Adjusted during render (rather than in an effect) per React's guidance on resetting state
  // when a prop changes.
  if (isTouch !== prevIsTouch) {
    setPrevIsTouch(isTouch);
    if (!isTouch) setPinned(null);
  }

  if (!isTouch) return hasLiveData ? <>{children({ payload, label })}</> : null;

  const anchor = <span ref={anchorRef} hidden />;
  if (!pinned) return anchor;
  const content = children(pinned);

  if (isNarrow) {
    return (
      <>
        {anchor}
        {createPortal(
          <div className="fixed inset-x-0 bottom-0 z-50 animate-in slide-in-from-bottom duration-150">
            <div
              ref={boxRef}
              className="relative mx-auto max-w-md rounded-t-xl bg-popover text-popover-foreground shadow-[0_-4px_24px_rgb(0_0_0/0.35)]"
            >
              <div className="flex justify-center pt-2">
                <div className="h-1 w-10 rounded-full bg-muted" />
              </div>
              <button
                type="button"
                aria-label={t("chartTooltip.dismiss")}
                onClick={dismiss}
                className="absolute top-0 right-0 p-3 text-muted-foreground hover:text-foreground"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
              {/* The body's own box is dropped: the sheet already frames it. */}
              <div className="pl-4 pr-10 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] [&>*]:!border-0 [&>*]:!bg-transparent [&>*]:!p-0 [&>*]:!shadow-none">
                {content}
              </div>
            </div>
          </div>,
          document.body,
        )}
      </>
    );
  }

  return (
    <div ref={boxRef} className="relative">
      {anchor}
      {content}
      <button
        type="button"
        aria-label={t("chartTooltip.dismiss")}
        onClick={dismiss}
        className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full border border-border bg-popover text-muted-foreground hover:text-foreground"
      >
        <FontAwesomeIcon icon={faXmark} className="size-2.5" />
      </button>
    </div>
  );
}
