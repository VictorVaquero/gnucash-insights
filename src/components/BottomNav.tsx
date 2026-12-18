import { faEllipsis } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NAV_ITEMS, type NavItem } from "@/components/navItems";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

/** The pages that get their own button; everything else is under "More". */
const PRIMARY = ["/summary", "/expenses", "/register"];

const primaryItems = PRIMARY.flatMap((to) => NAV_ITEMS.filter((i) => i.to === to));
const moreItems = NAV_ITEMS.filter((i) => !PRIMARY.includes(i.to));

const tabCls = "flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px]";

const Item = (props: {
  item: NavItem;
  active: boolean;
  className: string;
  onClick: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <Link
      to={props.item.to}
      search={props.item.search}
      onClick={props.onClick}
      aria-current={props.active ? "page" : undefined}
      className={cn(
        props.className,
        props.active ? "font-medium text-brand" : "text-foreground/70",
      )}
    >
      <FontAwesomeIcon icon={props.item.icon} className="h-5 w-5" />
      <span>{t(props.item.labelKey)}</span>
    </Link>
  );
};

export const BottomNav = () => {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const isActive = (item: NavItem) => pathname.startsWith(item.to);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Keeps the end of the page from hiding behind the fixed bar. */}
      <div aria-hidden className="h-[calc(3.5rem+env(safe-area-inset-bottom))]" />
      {open && <div aria-hidden className="fixed inset-0 z-30 bg-black/50" onClick={close} />}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-secondary pb-[env(safe-area-inset-bottom)]">
        {open && (
          <div id="nav-more" className="border-b border-border p-3">
            <ul className="grid grid-cols-4 gap-1">
              {moreItems.map((item) => (
                <li key={item.to} className="flex">
                  <Item item={item} active={isActive(item)} className={tabCls} onClick={close} />
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-end gap-1 border-t border-border pt-2">
              <ThemeToggle />
              <LanguageSwitcher />
            </div>
          </div>
        )}
        <nav aria-label={t("nav.main")} className="flex">
          {primaryItems.map((item) => (
            <Item
              key={item.to}
              item={item}
              active={!open && isActive(item)}
              className={tabCls}
              onClick={close}
            />
          ))}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="nav-more"
            onClick={() => setOpen((v) => !v)}
            className={cn(
              tabCls,
              open || moreItems.some(isActive) ? "font-medium text-brand" : "text-foreground/70",
            )}
          >
            <FontAwesomeIcon icon={faEllipsis} className="h-5 w-5" />
            <span>{t("nav.more")}</span>
          </button>
        </nav>
      </div>
    </>
  );
};
