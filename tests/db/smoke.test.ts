import { describe, expect, it } from "vitest";
import { createDb } from "./harness";

describe("migrations", () => {
  it("apply cleanly to a real Postgres", async () => {
    const db = await createDb();
    const r = await db.query<{ n: string }>(
      "select count(*)::text as n from information_schema.tables where table_schema='public'",
    );
    expect(Number(r.rows[0].n)).toBeGreaterThanOrEqual(11);
  }, 60_000);
});
