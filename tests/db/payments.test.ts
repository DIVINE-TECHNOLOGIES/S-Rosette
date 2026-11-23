import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { as, createDb, createOrderSql, failure, seedBasics } from "./harness";

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
}, 60_000);
beforeEach(() => db.exec("begin"));
afterEach(() => db.exec("rollback"));

type Order = { id: string; order_number: string; total_amount: number };
type Status = { status: string };

async function service<T>(sql: string, params: unknown[] = []) {
  return as(db, "service_role", null, () => db.query<T>(sql, params));
}

async function onlineOrder(key: string, variantId: string, price: number, qty = 1, rzp = "order_TEST1") {
  const q = createOrderSql(key, "razorpay", [{ variant_id: variantId, quantity: qty, unit_price: price }]);
  const r = (await service<{ r: Order }>(q.sql, q.params)).rows[0].r;
  await service("select public.attach_razorpay_order($1,$2)", [r.id, rzp]);
  return r;
}

const capture = async (rzp: string, pay: string, amount: number, evt: string, type = "payment.captured") =>
  (await service<{ r: Status }>("select public.record_payment_captured($1,$2,$3,$4,$5) as r", [rzp, pay, amount, evt, type])).rows[0].r;

async function order(id: string) {
  return (await db.query<Record<string, unknown>>("select * from public.orders where id=$1", [id])).rows[0];
}
async function stockOf(variantId: string) {
  return (await db.query<{ s: number }>("select stock_quantity as s from public.product_variants where id=$1", [variantId])).rows[0].s;
}
async function eventCount() {
  return Number((await db.query<{ n: string }>("select count(*)::text as n from public.payment_events")).rows[0].n);
}

describe("successful online payment", () => {
  it("captures, confirms the order and records the payment id", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000001", variantId, price);
    expect((await order(o.id)).payment_status).toBe("pending");

    const res = await capture("order_TEST1", "pay_AAA", price, "evt_1");
    expect(res.status).toBe("captured");
    expect(await order(o.id)).toMatchObject({ payment_status: "captured", order_status: "confirmed", razorpay_payment_id: "pay_AAA", needs_review: false });
  });

  it("is idempotent: a duplicate webhook delivery changes nothing", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000002", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    const again = await capture("order_TEST1", "pay_AAA", price, "evt_1");
    expect(again.status).toBe("duplicate_event");
    expect(await eventCount()).toBe(1);
    expect((await order(o.id)).payment_status).toBe("captured");
    expect(await stockOf(variantId)).toBe(4); // reserved once, never again
  });

  it("browser callback and webhook for the same payment don't double-apply (either order)", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000003", variantId, price);
    const first = await capture("order_TEST1", "pay_AAA", price, "verify:pay_AAA", "client.verify");
    const second = await capture("order_TEST1", "pay_AAA", price, "evt_webhook", "payment.captured");
    expect(first.status).toBe("captured");
    expect(second.status).toBe("already_captured");
    expect(await stockOf(variantId)).toBe(4);
    expect((await order(o.id)).needs_review).toBe(false);
  });
});

describe("payment anomalies", () => {
  it("never captures when the paid amount differs from the order total", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000004", variantId, price);
    const res = await capture("order_TEST1", "pay_AAA", price - 1, "evt_1");
    expect(res.status).toBe("amount_mismatch");
    expect(await order(o.id)).toMatchObject({ payment_status: "pending", needs_review: true, review_reason: "amount_mismatch" });
  });

  it("flags a second, different payment against an already-paid order", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000005", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    const res = await capture("order_TEST1", "pay_BBB", price, "evt_2");
    expect(res.status).toBe("duplicate_payment");
    expect(await order(o.id)).toMatchObject({ razorpay_payment_id: "pay_AAA", needs_review: true, review_reason: "duplicate_payment" });
  });

  it("ignores events for unknown Razorpay orders without crashing", async () => {
    const res = await capture("order_DOES_NOT_EXIST", "pay_X", 100, "evt_x");
    expect(res.status).toBe("order_not_found");
  });

  it("a failed attempt marks failed, a later success still captures", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000006", variantId, price);
    await service("select public.record_payment_failed($1,$2,$3)", ["order_TEST1", "evt_f1", "payment.failed"]);
    expect((await order(o.id)).payment_status).toBe("failed");
    await capture("order_TEST1", "pay_AAA", price, "evt_2");
    expect((await order(o.id)).payment_status).toBe("captured");
  });

  it("a failure event arriving after success never un-pays the order", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000007", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    await service("select public.record_payment_failed($1,$2,$3)", ["order_TEST1", "evt_late_fail", "payment.failed"]);
    expect((await order(o.id)).payment_status).toBe("captured");
  });
});

describe("reservation expiry and late payment", () => {
  async function expire(orderId: string) {
    await db.query("update public.orders set created_at = now() - interval '45 minutes' where id=$1", [orderId]);
    return (await service<{ n: number }>("select public.release_expired_reservations(30) as n")).rows[0].n;
  }

  it("expires unpaid online orders and returns their stock", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000008", variantId, price, 2);
    expect(await stockOf(variantId)).toBe(3);
    expect(await expire(o.id)).toBe(1);
    expect(await stockOf(variantId)).toBe(5);
    expect(await order(o.id)).toMatchObject({ order_status: "cancelled", cancel_reason: "payment_window_expired", stock_deducted: false });
    expect(await expire(o.id)).toBe(0); // second sweep does nothing → no double restock
    expect(await stockOf(variantId)).toBe(5);
  });

  it("never expires COD orders or paid orders", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const cod = createOrderSql("cod-key-000000001", "cod", [{ variant_id: variantId, quantity: 1, unit_price: price }]);
    const c = (await service<{ r: Order }>(cod.sql, cod.params)).rows[0].r;
    const paid = await onlineOrder("online-key-0000009", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    await db.query("update public.orders set created_at = now() - interval '45 minutes'");
    const n = (await service<{ n: number }>("select public.release_expired_reservations(30) as n")).rows[0].n;
    expect(n).toBe(0);
    expect((await order(c.id)).order_status).toBe("pending");
    expect((await order(paid.id)).order_status).toBe("confirmed");
  });

  it("revives an expired order when the payment lands late and stock remains", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000010", variantId, price);
    await expire(o.id);
    const res = await capture("order_TEST1", "pay_AAA", price, "evt_late");
    expect(res.status).toBe("captured_revived");
    expect(await order(o.id)).toMatchObject({ payment_status: "captured", order_status: "confirmed", stock_deducted: true });
    expect(await stockOf(variantId)).toBe(4);
  });

  it("flags for refund review when the stock was sold to someone else meanwhile", async () => {
    const { variantId, price } = await seedBasics(db, 1);
    const o = await onlineOrder("online-key-0000011", variantId, price);
    await expire(o.id);
    const other = createOrderSql("cod-key-000000002", "cod", [{ variant_id: variantId, quantity: 1, unit_price: price }]);
    await service(other.sql, other.params); // takes the last unit
    const res = await capture("order_TEST1", "pay_AAA", price, "evt_late");
    expect(res.status).toBe("paid_on_cancelled_order");
    expect(await order(o.id)).toMatchObject({ payment_status: "captured", order_status: "cancelled", needs_review: true, review_reason: "paid_on_cancelled_order" });
    expect(await stockOf(variantId)).toBe(0); // no phantom stock created
  });

  it("does not auto-revive an order the admin cancelled", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000012", variantId, price);
    await service("select public.cancel_order_system($1,$2)", [o.id, "admin_cancelled"]);
    const res = await capture("order_TEST1", "pay_AAA", price, "evt_1");
    expect(res.status).toBe("paid_on_cancelled_order");
    expect(await stockOf(variantId)).toBe(5);
  });
});

describe("refunds", () => {
  it("full refund marks the order refunded", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000013", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    const r = (await service<{ r: Status }>("select public.record_payment_refunded($1,$2,$3,$4) as r", ["pay_AAA", price, "evt_r1", "refund.processed"])).rows[0].r;
    expect(r.status).toBe("refunded");
    expect((await order(o.id)).payment_status).toBe("refunded");
  });

  it("partial refund keeps payment captured but flags the order", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000014", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    const r = (await service<{ r: Status }>("select public.record_payment_refunded($1,$2,$3,$4) as r", ["pay_AAA", 1000, "evt_r2", "refund.processed"])).rows[0].r;
    expect(r.status).toBe("partial_refund");
    expect(await order(o.id)).toMatchObject({ payment_status: "captured", needs_review: true });
  });

  it("a replayed refund event is ignored", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    await onlineOrder("online-key-0000015", variantId, price);
    await capture("order_TEST1", "pay_AAA", price, "evt_1");
    await service("select public.record_payment_refunded($1,$2,$3,$4)", ["pay_AAA", price, "evt_r3", "refund.processed"]);
    const again = (await service<{ r: Status }>("select public.record_payment_refunded($1,$2,$3,$4) as r", ["pay_AAA", price, "evt_r3", "refund.processed"])).rows[0].r;
    expect(again.status).toBe("duplicate_event");
  });
});

describe("razorpay order linking", () => {
  it("refuses to re-point an order at a different Razorpay order", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await onlineOrder("online-key-0000016", variantId, price);
    await db.exec("set role service_role");
    const msg = await failure(db, "select public.attach_razorpay_order($1,$2)", [o.id, "order_OTHER"]);
    await db.exec("reset role");
    expect(msg).toMatch(/razorpay_order_already_attached/);
  });

  it("rejects the same payment id being recorded on two different orders (unique)", async () => {
    const { variantId, price } = await seedBasics(db, 9);
    await onlineOrder("online-key-0000017", variantId, price, 1, "order_ONE");
    await onlineOrder("online-key-0000018", variantId, price, 1, "order_TWO");
    await capture("order_ONE", "pay_SHARED", price, "evt_1");
    await db.exec("set role service_role");
    const msg = await failure(db, "select public.record_payment_captured($1,$2,$3,$4,$5)", ["order_TWO", "pay_SHARED", price, "evt_2", "payment.captured"]);
    await db.exec("reset role");
    expect(msg).toMatch(/unique|duplicate/i);
  });
});
