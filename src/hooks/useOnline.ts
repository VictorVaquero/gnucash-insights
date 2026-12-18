import { useSyncExternalStore } from "react";

import { unreachable } from "@/services/offlineCache";

const subscribe = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);
  const unsubscribe = unreachable.subscribe(notify);
  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
    unsubscribe();
  };
};

export const useOnline = () =>
  useSyncExternalStore(subscribe, () => navigator.onLine && !unreachable.get());
