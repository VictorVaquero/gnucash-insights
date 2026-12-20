import { faChevronDown, faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";

import type { StackPeriodicity } from "@/common/analytics";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const OPTIONS: StackPeriodicity[] = ["monthly", "quarterly", "yearly"];
const STEP =
  "flex h-8 w-8 items-center justify-center text-xs text-muted-foreground enabled:cursor-pointer enabled:hover:bg-accent disabled:opacity-40";

/** "‹ July 2026 ›" plus how long a period is, as one compact control. */
export const PeriodPicker = (props: {
  periodicity: StackPeriodicity;
  onPeriodicity: (p: StackPeriodicity) => void;
  label: string;
  note?: string;
  onPrevious?: () => void;
  onNext?: () => void;
}) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center divide-x divide-border overflow-hidden rounded-md border border-border bg-card">
      <button
        type="button"
        className={STEP}
        aria-label={t("expenses.period.previous")}
        disabled={!props.onPrevious}
        onClick={props.onPrevious}
      >
        <FontAwesomeIcon icon={faChevronLeft} />
      </button>
      <p className="min-w-36 px-3 text-center text-sm font-medium" aria-live="polite">
        {props.label}
        {props.note && (
          <span className="ml-1 text-xs font-normal text-muted-foreground">· {props.note}</span>
        )}
      </p>
      <button
        type="button"
        className={STEP}
        aria-label={t("expenses.period.next")}
        disabled={!props.onNext}
        onClick={props.onNext}
      >
        <FontAwesomeIcon icon={faChevronRight} />
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("common.periodicity.label")}
          className="flex h-8 cursor-pointer items-center gap-1.5 px-3 text-sm hover:bg-accent"
        >
          {t(`common.periodicity.${props.periodicity}`)}
          <FontAwesomeIcon icon={faChevronDown} className="text-xs text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup
            value={props.periodicity}
            onValueChange={(v) => props.onPeriodicity(v as StackPeriodicity)}
          >
            {OPTIONS.map((o) => (
              <DropdownMenuRadioItem key={o} value={o}>
                {t(`common.periodicity.${o}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
