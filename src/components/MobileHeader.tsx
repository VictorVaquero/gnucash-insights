import { AccountMenu } from "@/components/AccountMenu";
import { useHideOnScroll } from "@/hooks/useHideOnScroll";
import { cn } from "@/lib/utils";

/**
 * Phones only: the page title and the account button. Scrolling down tucks it away, scrolling
 * up brings it back.
 */
export const MobileHeader = ({ title }: { title: string }) => {
  const hidden = useHideOnScroll();
  return (
    <>
      {/* Keeps the start of the page from hiding behind the fixed header. */}
      <div aria-hidden className="h-[calc(3rem+env(safe-area-inset-top))]" />
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-20 border-b border-border bg-background pt-[env(safe-area-inset-top)] transition-transform duration-200 focus-within:translate-y-0",
          hidden && "-translate-y-full",
        )}
      >
        <div className="flex h-12 items-center justify-between gap-3 px-4">
          <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
          <AccountMenu className="shrink-0" />
        </div>
      </header>
    </>
  );
};
