import { AccountMenu } from "@/components/AccountMenu";

/** Phones only: the page title and the account button, staying put while the page scrolls. */
export const MobileHeader = ({ title }: { title: string }) => (
  <>
    {/* Keeps the start of the page from hiding behind the fixed header. */}
    <div aria-hidden className="h-[calc(3rem+env(safe-area-inset-top))]" />
    <header className="fixed inset-x-0 top-0 z-20 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
      <div className="flex h-12 items-center justify-between gap-3 px-4">
        <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
        <AccountMenu className="shrink-0" />
      </div>
    </header>
  </>
);
