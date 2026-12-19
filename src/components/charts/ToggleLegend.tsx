import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

export interface LegendItem {
  key: string;
  label: string;
  color: string;
}

/** A legend whose entries switch their series off and on. */
export const ToggleLegend = (props: {
  items: LegendItem[];
  hidden: ReadonlySet<string>;
  onToggle: (key: string) => void;
  className?: string;
}) => {
  const { t } = useTranslation();
  return (
    <ul
      aria-label={t("charts.legend")}
      className={cn(
        "flex max-h-20 shrink-0 flex-wrap justify-center gap-x-2 overflow-y-auto text-xs",
        props.className,
      )}
    >
      {props.items.map((item) => {
        const off = props.hidden.has(item.key);
        return (
          <li key={item.key}>
            <button
              type="button"
              aria-pressed={!off}
              title={t("charts.toggle")}
              onClick={() => props.onToggle(item.key)}
              className={cn(
                "flex min-h-6 cursor-pointer items-center gap-1.5 rounded px-1 hover:bg-accent",
                off && "text-muted-foreground line-through",
              )}
            >
              <span
                className="size-2 shrink-0 rounded-full border"
                style={{
                  borderColor: item.color,
                  backgroundColor: off ? "transparent" : item.color,
                }}
              />
              {item.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
};
