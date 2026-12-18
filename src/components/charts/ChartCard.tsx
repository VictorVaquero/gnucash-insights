import { use, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useTranslation } from "react-i18next";

import { useIsNarrowViewport } from "@/common/utils";
import { AccordionContext } from "@/components/charts/accordionContext";
import { useExpandableRegion } from "@/components/charts/ExpandableRegion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ExpandIcon = (props: { expanded: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-4"
    aria-hidden="true"
  >
    {props.expanded ? (
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    ) : (
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    )}
  </svg>
);

export const ChartCard = (props: {
  title: string;
  hint?: string;
  className?: string;
  /** Layout classes for this card's grid cell while expanded (spans, min heights, ...). */
  expandedClassName?: string;
  /** On phones, start as a closed title bar; the content is not mounted until opened. */
  collapsedOnPhone?: boolean;
  /** The one collapsible chart that starts open. */
  defaultOpenOnPhone?: boolean;
  children: ReactNode;
}) => {
  const { t } = useTranslation();
  const id = useId();
  const region = useExpandableRegion();
  const isNarrowViewport = useIsNarrowViewport();
  const accordion = use(AccordionContext);
  const [ownOpen, setOwnOpen] = useState(!!props.defaultOpenOnPhone);
  const open = accordion?.openId === undefined ? ownOpen : accordion.openId === id;
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleOpen = () => {
    if (!accordion) return setOwnOpen((v) => !v);
    // Closing a chart above moves this one: keep its title under the finger.
    const before = rootRef.current?.getBoundingClientRect().top ?? 0;
    flushSync(() => accordion.setOpenId(open ? null : id));
    const moved = (rootRef.current?.getBoundingClientRect().top ?? 0) - before;
    if (moved) window.scrollBy(0, moved);
  };
  const collapsible = !!props.collapsedOnPhone && isNarrowViewport;
  const showContent = !collapsible || open;
  const isExpanded = region?.expandedId === id;

  const toggle = () => region?.toggle(id);
  const isHidden = !!region?.hideOthers && !!region.expandedId && !isExpanded;

  const label = isExpanded
    ? t("common.collapseChart", { title: props.title })
    : t("common.expandChart", { title: props.title });

  return (
    <div
      ref={rootRef}
      className={cn(
        "md:h-full md:min-h-0 min-w-0",
        props.className,
        isExpanded && props.expandedClassName,
        isHidden && "hidden",
      )}
    >
      <Card className="flex flex-col h-full md:min-h-0 overflow-hidden">
        <CardHeader className={cn(props.hint && "items-baseline gap-3")}>
          <CardTitle className={cn(collapsible && "flex-1")}>
            {collapsible ? (
              <button
                type="button"
                aria-expanded={open}
                onClick={toggleOpen}
                className="-my-2 flex w-full items-center justify-between gap-3 py-2 text-left"
              >
                {props.title}
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className={cn(
                    "size-4 text-muted-foreground transition-transform",
                    open && "rotate-180",
                  )}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                </svg>
              </button>
            ) : (
              props.title
            )}
          </CardTitle>
          <div className="flex items-baseline gap-3">
            {props.hint && (
              <span className="text-xs text-muted-foreground text-right shrink-0 hidden sm:block">
                {props.hint}
              </span>
            )}
            {region && !collapsible && (
              <button
                type="button"
                onClick={toggle}
                aria-label={label}
                aria-pressed={isExpanded}
                title={label}
                className="-m-2 p-2 self-center text-muted-foreground hover:text-foreground"
              >
                <ExpandIcon expanded={isExpanded} />
              </button>
            )}
          </div>
        </CardHeader>
        {showContent && (
          <CardContent className="flex-1 min-h-72 min-w-0 md:min-h-0 overflow-hidden">
            {props.children}
          </CardContent>
        )}
      </Card>
    </div>
  );
};
