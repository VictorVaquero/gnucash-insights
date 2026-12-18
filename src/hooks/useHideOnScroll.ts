import { useEffect, useState } from "react";

/** Ignores the small jitter of a finger resting on the screen. */
const THRESHOLD = 8;

/** True after scrolling the page down, false again after scrolling up or near the top. */
export function useHideOnScroll(topMargin = 64) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y <= topMargin) setHidden(false);
      else if (Math.abs(y - last) < THRESHOLD) return;
      else setHidden(y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [topMargin]);

  return hidden;
}
