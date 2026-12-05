import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { as, createDb, createOrderSql, failure, seedBasics } from "./harness";

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
}, 60_000);
beforeEach(() => db.exec("begin"));
afterEach(() => db.exec("rollback"));

const KEY = (n: number) => `checkout-key-${String(n).padStart(8, "0")}`;

async function stockOf(variantId: string) {
  const r = await db.query<{ s: number }>("select stock_quantity as s from public.product_variants where id=$1", [variantId]);
  return r.rows[0].s;
}
async function orderCount() {
  const r = await db.query<{ n: string }>("select count(*)::text as n from public.orders");
  return Number(r.rows[0].n);
}
const place = (key: string, method: "cod" | "upi", lines: { variant_id: string; quantity: number; unit_price: number }[], ship = 0, fee = 0) => {
  const q = createOrderSql(key, method, lines, ship, fee);
  return as(db, "service_role", null, () => db.query<{ r: Record<string, unknown> }>(q.sql, q.params));
};

describe("create_order", () => {
  it("creates an order, snapshots items and reserves stock", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const res = await place(KEY(1), "cod", [{ variant_id: variantId, quantity: 2, unit_price: price }], 5000, 2000);
    const r = res.rows[0].r;

    expect(r.order_number).toMatch(/^ORD-\d{6}$/);
    expect(String(r.public_token)).toHaveLength(64);
    expect(r.total_amount).toBe(price * 2 + 5000 + 2000);
    expect(r.existing).toBe(false);
    expect(await stockOf(variantId)).toBe(3);

    const items = await db.query<{ unit_price: number; quantity: number; line_total: number; variant_name_snapshot: string; product_name_snapshot: string }>(
      "select * from public.order_items",
    );
    expect(items.rows).toHaveLength(1);
    expect(items.rows[0]).toMatchObject({ unit_price: price, quantity: 2, line_total: price * 2, variant_name_snapshot: "iPhone 15", product_name_snapshot: "Case A" });

    const o = await db.query<{ payment_status: string; order_status: string; stock_deducted: boolean; payment_method: string }>("select * from public.orders");
    expect(o.rows[0]).toMatchObject({ payment_status: "pending", order_status: "placed", stock_deducted: true, payment_method: "cod" });
  });

  it("is idempotent: the same checkout key never creates a second order or deducts stock twice", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const line = [{ variant_id: variantId, quantity: 2, unit_price: price }];
    const a = (await place(KEY(2), "cod", line)).rows[0].r;
    const b = (await place(KEY(2), "cod", line)).rows[0].r;

    expect(b.existing).toBe(true);
    expect(b.order_number).toBe(a.order_number);
    expect(await orderCount()).toBe(1);
    expect(await stockOf(variantId)).toBe(3);
  });

  it("rejects reusing a checkout key with a different payment method", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const line = [{ variant_id: variantId, quantity: 1, unit_price: price }];
    await place(KEY(3), "cod", line);
    const q = createOrderSql(KEY(3), "upi", line);
    await db.exec("set role service_role");
    const msg = await failure(db, q.sql, q.params);
    await db.exec("reset role");
    expect(msg).toMatch(/checkout_key_conflict/);
  });

  it("rejects insufficient stock, reports availability, and leaves nothing behind", async () => {
    const { variantId, price } = await seedBasics(db, 2);
    const q = createOrderSql(KEY(4), "cod", [{ variant_id: variantId, quantity: 3, unit_price: price }]);
    await db.exec("set role service_role");
    const msg = await failure(db, q.sql, q.params);
    await db.exec("reset role");
    expect(msg).toMatch(/insufficient_stock/);
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variantId)).toBe(2);
  });

  it("cannot oversell: with stock 1 the second buyer is rejected", async () => {
    const { variantId, price } = await seedBasics(db, 1);
    const line = [{ variant_id: variantId, quantity: 1, unit_price: price }];
    await place(KEY(5), "cod", line);
    expect(await stockOf(variantId)).toBe(0);

    const q = createOrderSql(KEY(6), "cod", line);
    await db.exec("set role service_role");
    const msg = await failure(db, q.sql, q.params);
    await db.exec("reset role");
    expect(msg).toMatch(/insufficient_stock/);
    expect(await orderCount()).toBe(1);
  });

  it("merges split lines of one variant so stock cannot be bypassed", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const q = createOrderSql(KEY(7), "cod", [
      { variant_id: variantId, quantity: 3, unit_price: price },
      { variant_id: variantId, quantity: 3, unit_price: price },
    ]);
    await db.exec("set role service_role");
    const msg = await failure(db, q.sql, q.params);
    await db.exec("reset role");
    expect(msg).toMatch(/insufficient_stock/);
  });

  it("rejects a tampered or stale price", async () => {
    const { variantId } = await seedBasics(db, 5, 49900);
    const q = createOrderSql(KEY(8), "cod", [{ variant_id: variantId, quantity: 1, unit_price: 100 }]);
    await db.exec("set role service_role");
    const msg = await failure(db, q.sql, q.params);
    await db.exec("reset role");
    expect(msg).toMatch(/price_changed/);
    expect(await stockOf(variantId)).toBe(5);
  });

  it("honours a variant price override", async () => {
    const { variantId } = await seedBasics(db, 5, 49900);
    await db.query("update public.product_variants set price_override = 59900 where id = $1", [variantId]);
    const ok = await place(KEY(9), "cod", [{ variant_id: variantId, quantity: 1, unit_price: 59900 }]);
    expect(ok.rows[0].r.total_amount).toBe(59900);
  });

  it("rejects unpublished products, inactive variants and unknown variants", async () => {
    const { variantId, productId, price } = await seedBasics(db, 5);
    const line = [{ variant_id: variantId, quantity: 1, unit_price: price }];

    await db.query("update public.product_variants set is_active=false where id=$1", [variantId]);
    let q = createOrderSql(KEY(10), "cod", line);
    await db.exec("set role service_role");
    expect(await failure(db, q.sql, q.params)).toMatch(/variant_unavailable/);
    await db.exec("reset role");

    await db.query("update public.product_variants set is_active=true where id=$1", [variantId]);
    await db.query("update public.products set is_published=false where id=$1", [productId]);
    q = createOrderSql(KEY(11), "cod", line);
    await db.exec("set role service_role");
    expect(await failure(db, q.sql, q.params)).toMatch(/variant_unavailable/);
    await db.exec("reset role");

    q = createOrderSql(KEY(12), "cod", [{ variant_id: "99999999-9999-4999-8999-999999999999", quantity: 1, unit_price: price }]);
    await db.exec("set role service_role");
    expect(await failure(db, q.sql, q.params)).toMatch(/variant_not_found/);
    await db.exec("reset role");
  });

  it("only allows a COD fee on COD orders", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const q = createOrderSql(KEY(13), "upi", [{ variant_id: variantId, quantity: 1, unit_price: price }], 0, 2000);
    await db.exec("set role service_role");
    const msg = await failure(db, q.sql, q.params);
    await db.exec("reset role");
    expect(msg).toMatch(/invalid_amount/);
  });

  it("creates an UNPAID payment record for both methods (COD is never paid on placement)", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const line = [{ variant_id: variantId, quantity: 1, unit_price: price }];
    await place(KEY(20), "cod", line);
    await place(KEY(21), "upi", line);
    const r = await db.query<{ payment_method: string; payment_status: string; amount: number }>(
      "select payment_method, payment_status, amount from public.payments order by payment_method");
    expect(r.rows).toEqual([
      { payment_method: "cod", payment_status: "pending", amount: price },
      { payment_method: "upi", payment_status: "pending", amount: price },
    ]);
  });

  it("refuses a payment method the owner has switched off", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    await db.exec("update public.payment_settings set cod_enabled = false");
    const q = createOrderSql(KEY(22), "cod", [{ variant_id: variantId, quantity: 1, unit_price: price }]);
    await db.exec("set role service_role");
    expect(await failure(db, q.sql, q.params)).toMatch(/payment_method_disabled/);
    await db.exec("reset role");
    await db.exec("update public.payment_settings set upi_enabled = false");
    const q2 = createOrderSql(KEY(23), "upi", [{ variant_id: variantId, quantity: 1, unit_price: price }]);
    await db.exec("set role service_role");
    expect(await failure(db, q2.sql, q2.params)).toMatch(/payment_method_disabled/);
    await db.exec("reset role");
    expect(await orderCount()).toBe(0);
    expect(await stockOf(variantId)).toBe(5);
  });

  it("rejects the old gateway method", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const q = createOrderSql(KEY(24), "razorpay" as never, [{ variant_id: variantId, quantity: 1, unit_price: price }]);
    await db.exec("set role service_role");
    expect(await failure(db, q.sql, q.params)).toMatch(/invalid_payment_method/);
    await db.exec("reset role");
  });

  it("reuses one customer row per phone number", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const line = [{ variant_id: variantId, quantity: 1, unit_price: price }];
    await place(KEY(14), "cod", line);
    await place(KEY(15), "cod", line);
    const c = await db.query<{ n: string }>("select count(*)::text as n from public.customers");
    expect(Number(c.rows[0].n)).toBe(1);
  });
});
