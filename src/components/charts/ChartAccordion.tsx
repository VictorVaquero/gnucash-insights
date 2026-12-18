import { useState, type ReactNode } from "react";

import { AccordionContext } from "@/components/charts/accordionContext";

/** On phones, the collapsible charts inside open one at a time. */
export const ChartAccordion = ({ children }: { children: ReactNode }) => {
  const [openId, setOpenId] = useState<string | null>();
  return <AccordionContext value={{ openId, setOpenId }}>{children}</AccordionContext>;
};
