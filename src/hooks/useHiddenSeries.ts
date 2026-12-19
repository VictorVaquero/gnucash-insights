import { useState } from "react";

/** Which chart series the reader has switched off by clicking them in a legend or list. */
export const useHiddenSeries = () => {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (key: string) =>
    setHidden((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  return { hidden, toggle };
};
