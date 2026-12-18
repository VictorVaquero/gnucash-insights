import { faSliders, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

const Sheet = ({ onClose, children }: { onClose: () => void; children: ReactNode }) => {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    // jsdom has no showModal.
    dialog?.showModal?.();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      dialog?.close?.();
    };
  }, []);

  return (
    // The click handler only closes on the backdrop; keyboards have Escape and the button.
    <dialog
      ref={ref}
      aria-label={t("filterSheet.title")}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-xl border-t border-border bg-background p-0 text-foreground backdrop:bg-black/50"
    >
      <div className="max-h-[85dvh] overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background px-4 py-2">
          <h2 className="font-semibold">{t("filterSheet.title")}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground"
          >
            {t("filterSheet.done")}
          </button>
        </div>
        <div className="flex flex-col gap-3 p-4">{children}</div>
      </div>
    </dialog>
  );
};

/** On phones the filters live in a bottom sheet; the button says how many are active. */
export const FilterSheet = ({
  count,
  label,
  children,
}: {
  count: number;
  /** Button text, when "Filters" is not the right word. */
  label?: string;
  children: ReactNode;
}) => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium"
      >
        <FontAwesomeIcon icon={faSliders} />
        {label ?? (count ? t("filterSheet.buttonCount", { count }) : t("filterSheet.title"))}
      </button>
      {open && <Sheet onClose={() => setOpen(false)}>{children}</Sheet>}
    </>
  );
};

/** An active filter that is not a search term (type, dates...), removable from outside. */
export const ActiveChip = ({ label, onRemove }: { label: string; onRemove: () => void }) => {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center overflow-hidden rounded-full border border-border bg-muted text-xs">
      <span className="py-1 pl-2.5 font-medium">{label}</span>
      <button
        type="button"
        aria-label={t("common.filters.remove", { filter: label })}
        className="px-2 py-1"
        onClick={onRemove}
      >
        <FontAwesomeIcon icon={faXmark} />
      </button>
    </span>
  );
};
