import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/useAuthContext";
import { cn } from "@/lib/utils";
import { Link, useRouterState } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";

export const AccountMenu = ({
  className = "fixed top-2 right-2 z-50",
}: {
  /** Where the button sits; by default it floats over the top right corner. */
  className?: string;
}) => {
  const selected = useRouterState({ select: (state) => state.location.pathname });
  const redirect = useRouterState({ select: (state) => state.location.search.redirect });
  const { user, isAuthenticated, signOut } = useAuth();
  const firstLetter = user?.toUpperCase().substring(0, 1);
  const { t } = useTranslation();
  const handleSignOut = useCallback(() => signOut(), [signOut]);
  const loginSearch = useMemo(() => ({ redirect: redirect ?? selected }), [redirect, selected]);

  return (
    <div className={cn("cursor-pointer", className)}>
      {isAuthenticated() ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="h-8 w-8 rounded-full flex flex-col justify-center items-center bg-sky-300 text-black">
              {firstLetter}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={handleSignOut}>{t("accountMenu.logOut")}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Link className="text-foreground" to="/login" search={loginSearch}>
          {t("accountMenu.logIn")}
        </Link>
      )}
    </div>
  );
};
