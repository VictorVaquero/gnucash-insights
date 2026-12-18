import { useTranslation } from "react-i18next";

import { useOnline } from "@/hooks/useOnline";

export const OfflineNotice = () => {
  const online = useOnline();
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-1 z-50 flex justify-center"
    >
      {!online && (
        <p className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground shadow">
          {t("common.offline")}
        </p>
      )}
    </div>
  );
};
