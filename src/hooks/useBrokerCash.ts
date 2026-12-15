import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/contexts/useAuthContext";
import { splitSumOptions } from "@/db/queries/global";
import { holdingAccountsOptions } from "@/db/queries/investments";
import { getConfig } from "@/db/utils";
import { useBook, useDB } from "@/hooks/useDB";
import { isCashName } from "@/routes/investments/-returns";

/** Uninvested money held in accounts under Investments. */
export const useBrokerCash = (): number => {
  const { user } = useAuth();
  const { db } = useDB();
  const { bookId } = useBook();
  const dbconf = getConfig(user);
  const { data: accounts } = useQuery(
    holdingAccountsOptions({ db, bookId, investmentsAccountId: dbconf.investments }),
  );
  const ids = (accounts ?? []).filter((a) => a.isCurrency && isCashName(a.name)).map((a) => a.id);
  // An empty list would mean "every account" to the closure query, so match nothing instead.
  const { data } = useQuery(splitSumOptions(db, bookId, ids.length > 0 ? ids : ["__no-account__"]));
  return data ?? 0;
};
