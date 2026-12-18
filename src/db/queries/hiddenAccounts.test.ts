import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { closedAccounts } from "@/common/register";
import { accountsTable, booksTable } from "@/db/schema";
import { createTestDb } from "@/test/db";

import { getHiddenAccountIds } from "./global";

const BOOK_ID = "book-hidden";

const seed = async () => {
  const db = await createTestDb();
  await db.insert(booksTable).values({
    id: BOOK_ID,
    version: "2",
    countAccount: 2,
    countCommodity: 0,
    countPrice: 0,
    countSchedxaction: 0,
    countTransaction: 0,
  });
  await db.insert(accountsTable).values([
    { bookId: BOOK_ID, id: "open", name: "open", accountType: "BANK" },
    { bookId: BOOK_ID, id: "old", name: "old", accountType: "BANK" },
  ]);
  return db;
};

describe("closed accounts", () => {
  it("reads the accounts hidden in GnuCash", async () => {
    const db = await seed();
    await db.run(sql`ALTER TABLE accounts ADD COLUMN hidden INTEGER`);
    await db.run(sql`UPDATE accounts SET hidden = (id = 'old')`);

    expect(await getHiddenAccountIds(db, BOOK_ID)).toEqual(["old"]);
  });

  it("finds none in a database loaded without the column", async () => {
    expect(await getHiddenAccountIds(await seed(), BOOK_ID)).toEqual([]);
  });

  it("closes the accounts below a hidden one", () => {
    const account = (id: string, parent: string | null) => ({
      id,
      parent,
      name: id,
      accountType: "BANK",
    });
    const map = new Map(
      [account("root", null), account("old", "root"), account("child", "old")].map((a) => [
        a.id,
        a,
      ]),
    );

    expect([...closedAccounts(["old"], map)]).toEqual(["old", "child"]);
  });
});
