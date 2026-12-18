import { cn } from "@/lib/utils";

/** Sideways-scrolling box that the keyboard can reach and scroll. */
export const ScrollRegion = ({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) => (
  <div role="region" aria-label={label} tabIndex={0} className={cn("overflow-x-auto", className)}>
    {children}
  </div>
);
