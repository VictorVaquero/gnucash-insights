import { and, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import type { AnyDB } from "../dbType";
import { accountsTable, splitsTable, transactionsTable } from "../schema";

/** The currency every amount on screen is shown in. */
const BOOK_CURRENCY = "EUR";

/**
 * A split's amount in euros. `splits.value` is in the *transaction's* currency, so for a purchase
 * abroad it is not euros. A euro account holds the exact euro amount in `quantity`; any other leg
 * of a foreign transaction is converted at the rate its euro legs were booked at.
 *
 * The enclosing query must join `transactions` and `accounts` to the split.
 */
export const splitValueInBookCurrency = <TDB extends AnyDB>(db: TDB) => {
  const leg = alias(splitsTable, "rate_split");
  const legAccount = alias(accountsTable, "rate_account");
  const rate = db
    .select({ rate: sql<number>`sum(${leg.quantity}) / sum(${leg.value})` })
    .from(leg)
    .innerJoin(legAccount, eq(legAccount.id, leg.account))
    .where(
      and(
        eq(leg.transactionId, splitsTable.transactionId),
        eq(legAccount.commodity, BOOK_CURRENCY),
      ),
    );

  return sql<number>`CASE
    WHEN ${accountsTable.commodity} = ${BOOK_CURRENCY} THEN ${splitsTable.quantity}
    WHEN ${transactionsTable.currencyId} = ${BOOK_CURRENCY} THEN ${splitsTable.value}
    ELSE ${splitsTable.value} * COALESCE((${rate}), 1)
  END`;
};
