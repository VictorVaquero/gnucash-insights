import { createContext } from "react";

export const AccordionContext = createContext<{
  /** `undefined` until the user picks: each chart's own default applies. */
  openId: string | null | undefined;
  setOpenId: (id: string | null) => void;
} | null>(null);
