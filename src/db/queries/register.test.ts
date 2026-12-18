import { beforeEach, describe, expect, it } from "vitest";
import { DateTime } from "luxon";

import type { RegisterSplit } from "@/common/register";
import type { AppDatabase } from "@/db/dbType";
import {
  accountsTable,
  booksTable,
  commoditiesTable,
  splitsTable,
  transactionsTable,
} from "@/db/schema";
import { createTestDb } from "@/test/db";

import { registerSplitsOptions } from "./register";

const BOOK_ID = "book-reg";
const date = DateTime.fromISO("2025-04-10T00:00:00.000Z", { setZone: true });

const account = (id: string, commodity: string) => ({
  bookId: BOOK_ID,
  id,
  name: id,
  accountType: "ASSET",
  commodity,
});
const transaction = (id: string, currencyId: string) => ({
  bookId: BOOK_ID,
  id,
  dateEntered: date,
  datePosted: date,
  ymdPosted: date,
  currencyId,
});
const split = (
  id: string,
  transactionId: string,
  accountId: string,
  value: number,
  quantity: number,
) => ({
  id,
  transactionId,
  account: accountId,
  value,
  quantity,
  isReconciled: "n",
  reconciledDate: date,
});

describe("db/queries/register", () => {
  let db: AppDatabase;

  beforeEach(async () => {
    db = await createTestDb();
    await db.insert(booksTable).values({
      id: BOOK_ID,
      version: "2.0.0",
      countAccount: 3,
      countCommodity: 2,
      countPrice: 0,
      countSchedxaction: 0,
      countTransaction: 2,
    });
    await db
      .insert(commoditiesTable)
      .values(["EUR", "ISK"].map((id) => ({ bookId: BOOK_ID, id, space: "CURRENCY" })));
    await db
      .insert(accountsTable)
      .values([account("food", "EUR"), account("fuel", "EUR"), account("cash-isk", "ISK")]);
    await db
      .insert(transactionsTable)
      .values([transaction("abroad", "ISK"), transaction("home", "EUR")]);
    await db
      .insert(splitsTable)
      .values([
        split("abroad-food", "abroad", "food", 3000, 20),
        split("abroad-fuel", "abroad", "fuel", 1500, 10),
        split("abroad-cash", "abroad", "cash-isk", -4500, -4500),
        split("home-food", "home", "food", 12, 12),
      ]);
  });

  it("gives every amount in euros, whatever currency the transaction was in", async () => {
    const options = registerSplitsOptions(db, BOOK_ID);
    const rows = await (options.queryFn as () => Promise<RegisterSplit[]>)();

    expect(
      Object.fromEntries(rows.map((r) => [r.splitId, Math.round(r.value * 100) / 100])),
    ).toEqual({
      "abroad-food": 20,
      "abroad-fuel": 10,
      "abroad-cash": -30,
      "home-food": 12,
    });
  });
});
