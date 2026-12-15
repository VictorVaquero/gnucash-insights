import { queryOptions, skipToken } from "@tanstack/react-query";
import { and, asc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";

import { AnyDB } from "../dbType";
import {
  accountsTable,
  commoditiesTable,
  pricesTable,
  splitsTable,
  transactionsTable,
} from "../schema";
import { getAccountsClosureQuery } from "./global";

// GnuCash tags every commodity with a "space": currencies live in "CURRENCY" (older files)
// or "ISO4217", tradeable securities live in a ticker namespace (NASDAQ, NYSE, FUND, ...).
// Accounts under Investments with a security are holdings. Those in a currency are either
// deposits (bills, term deposits) or plain cash; the caller tells them apart.
const CURRENCY_SPACES = ["CURRENCY", "ISO4217"];

const getHoldingAccountsQuery = <TDB extends AnyDB>({
  db,
  bookId,
  investmentsAccountId,
}: {
  db: TDB;
  bookId: string;
  investmentsAccountId: string;
}) => {
  const accountsFiltered = getAccountsClosureQuery(db, [investmentsAccountId]);
  // The parent account is the platform (Degiro, Ing, ...) the holding lives in.
  const parent = alias(accountsTable, "parent");
  return db
    .selectDistinct({
      id: accountsTable.id,
      name: accountsTable.name,
      parentId: accountsTable.parent,
      platform: parent.name,
      commodityId: commoditiesTable.id,
      ticker: commoditiesTable.code,
      commodityName: commoditiesTable.name,
      commoditySpace: commoditiesTable.space,
    })
    .from(accountsTable)
    .innerJoin(accountsFiltered, eq(accountsFiltered.id, accountsTable.id))
    .innerJoin(commoditiesTable, eq(commoditiesTable.id, accountsTable.commodity))
    .leftJoin(parent, eq(parent.id, accountsTable.parent))
    .where(eq(accountsTable.bookId, bookId));
};

export type HoldingAccount = Omit<
  Awaited<ReturnType<ReturnType<typeof getHoldingAccountsQuery>["execute"]>>[number],
  "commoditySpace"
> & { isCurrency: boolean };

export const holdingAccountsOptions = <TDB extends AnyDB>({
  db,
  bookId,
  investmentsAccountId,
}: {
  db: TDB | undefined;
  bookId: string | undefined;
  investmentsAccountId: string | undefined;
}) => {
  const enabled = !!db && !!bookId && !!investmentsAccountId;
  return queryOptions({
    queryKey: ["holdingAccounts", bookId, investmentsAccountId],
    queryFn: !enabled
      ? skipToken
      : async (): Promise<HoldingAccount[]> =>
          (await getHoldingAccountsQuery({ db, bookId, investmentsAccountId }).execute()).map(
            ({ commoditySpace, ...account }) => ({
              ...account,
              isCurrency: CURRENCY_SPACES.includes(commoditySpace),
            }),
          ),
    enabled,
  });
};

const getHoldingLotsQuery = <TDB extends AnyDB>({
  db,
  bookId,
  accountIds,
}: {
  db: TDB;
  bookId: string;
  accountIds: string[];
}) => {
  return db
    .select({
      accountId: splitsTable.account,
      transactionId: splitsTable.transactionId,
      date: transactionsTable.datePosted,
      quantity: splitsTable.quantity,
      value: splitsTable.value,
    })
    .from(splitsTable)
    .innerJoin(transactionsTable, eq(transactionsTable.id, splitsTable.transactionId))
    .where(and(eq(transactionsTable.bookId, bookId), inArray(splitsTable.account, accountIds)))
    .orderBy(asc(transactionsTable.datePosted));
};

export type HoldingLot = Awaited<
  ReturnType<ReturnType<typeof getHoldingLotsQuery>["execute"]>
>[number];

export const holdingLotsOptions = <TDB extends AnyDB>({
  db,
  bookId,
  accountIds,
}: {
  db: TDB | undefined;
  bookId: string | undefined;
  accountIds: string[];
}) => {
  const enabled = !!db && !!bookId && accountIds.length > 0;
  return queryOptions({
    queryKey: ["holdingLots", bookId, [...accountIds].sort()] as const,
    queryFn: !enabled
      ? skipToken
      : async () => getHoldingLotsQuery({ db, bookId, accountIds }).execute(),
    enabled,
  });
};

const getCommodityPricesQuery = <TDB extends AnyDB>({
  db,
  bookId,
  commodityIds,
}: {
  db: TDB;
  bookId: string;
  commodityIds: string[];
}) => {
  return db
    .select({
      commodityId: pricesTable.commodity,
      date: pricesTable.time,
      value: pricesTable.value,
    })
    .from(pricesTable)
    .where(and(eq(pricesTable.bookId, bookId), inArray(pricesTable.commodity, commodityIds)))
    .orderBy(asc(pricesTable.time));
};

export type CommodityPrice = Awaited<
  ReturnType<ReturnType<typeof getCommodityPricesQuery>["execute"]>
>[number];

export const commodityPricesOptions = <TDB extends AnyDB>({
  db,
  bookId,
  commodityIds,
}: {
  db: TDB | undefined;
  bookId: string | undefined;
  commodityIds: string[];
}) => {
  const enabled = !!db && !!bookId && commodityIds.length > 0;
  return queryOptions({
    queryKey: ["commodityPrices", bookId, [...commodityIds].sort()] as const,
    queryFn: !enabled
      ? skipToken
      : async () => getCommodityPricesQuery({ db, bookId, commodityIds }).execute(),
    enabled,
  });
};

const getIncomeSplitsQuery = <TDB extends AnyDB>({ db, bookId }: { db: TDB; bookId: string }) =>
  db
    .select({
      transactionId: splitsTable.transactionId,
      date: transactionsTable.datePosted,
      value: splitsTable.value,
      accountName: accountsTable.name,
      description: transactionsTable.description,
    })
    .from(splitsTable)
    .innerJoin(transactionsTable, eq(transactionsTable.id, splitsTable.transactionId))
    .innerJoin(accountsTable, eq(accountsTable.id, splitsTable.account))
    .where(and(eq(transactionsTable.bookId, bookId), eq(accountsTable.accountType, "INCOME")))
    .orderBy(asc(transactionsTable.datePosted));

export type IncomeSplit = Awaited<
  ReturnType<ReturnType<typeof getIncomeSplitsQuery>["execute"]>
>[number];

/** Every income split, to find the interest a deposit pays into some other account. */
export const incomeSplitsOptions = <TDB extends AnyDB>({
  db,
  bookId,
}: {
  db: TDB | undefined;
  bookId: string | undefined;
}) => {
  const enabled = !!db && !!bookId;
  return queryOptions({
    queryKey: ["incomeSplits", bookId],
    queryFn: !enabled ? skipToken : async () => getIncomeSplitsQuery({ db, bookId }).execute(),
    enabled,
  });
};
