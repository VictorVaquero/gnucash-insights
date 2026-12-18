import { useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** Sideways-scrolling box that the keyboard can reach and scroll. */
export const ScrollRegion = ({
  label,
  className,
  children,
  startAtEnd = false,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
  /** Open scrolled to the right, for time series whose latest columns matter most. */
  startAtEnd?: boolean;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (startAtEnd && ref.current) ref.current.scrollLeft = ref.current.scrollWidth;
  }, [startAtEnd]);
  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("overflow-x-auto", className)}
    >
      {children}
    </div>
  );
};
