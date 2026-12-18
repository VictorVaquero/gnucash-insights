import { createClient } from "@libsql/client";
import { drizzle as drizzleLibsql } from "drizzle-orm/libsql";

import { offlineFetch } from "@/services/offlineCache";

export const setupTursoDB = ({ url, token }: { url: string; token: string }) => {
  const client = createClient({ url, authToken: token, fetch: offlineFetch });
  return drizzleLibsql(client, { casing: "snake_case" });
};
