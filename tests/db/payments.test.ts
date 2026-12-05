/* eslint-disable @typescript-eslint/no-explicit-any */
import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ADMIN_ID, USER_ID, as, createDb, createOrderSql, failure, seedBasics } from "./harness";

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
}, 60_000);
beforeEach(() => db.exec("begin"));
afterEach(() => db.exec("rollback"));

type Placed = { id: string; order_number: string; public_token: string; total_amount: number };
let n = 0;
const key = () => `pay-key-${String(++n).padStart(10, "0")}`;

async function place(method: "upi" | "cod", variantId: string, price: number, qty = 1): Promise<Placed> {
  const q = createOrderSql(key(), method, [{ variant_id: variantId, quantity: qty, unit_price: price }]);
  return (await as(db, "service_role", null, () => db.query<{ r: Placed }>(q.sql, q.params))).rows[0].r;
}
const submit = (o: Placed, ref: string, shot: string | null = null) =>
  as(db, "service_role", null, () =>
    db.query<{ r: Record<string, unknown> }>("select public.submit_upi_payment($1,$2,$3,$4) as r", [o.order_number, o.public_token, ref, shot]));
const admin = <T>(fn: () => Promise<T>) => as(db, "authenticated", ADMIN_ID, fn);
const payOf = async (orderId: string) => (await db.query<Record<string, any>>("select * from public.payments where order_id=$1", [orderId])).rows[0];
const orderOf = async (id: string) => (await db.query<Record<string, any>>("select * from public.orders where id=$1", [id])).rows[0];
const stockOf = async (v: string) => (await db.query<{ s: number }>("select stock_quantity as s from public.product_variants where id=$1", [v])).rows[0].s;
const count = async (t: string) => Number((await db.query<{ n: string }>(`select count(*)::text as n from public.${t}`)).rows[0].n);

/** Run a statement expected to fail, as a given role. */
async function failAs(role: "service_role" | "authenticated", uid: string | null, sql: string, params: unknown[] = []) {
  await db.exec(`set role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid ?? ""]);
  try {
    return await failure(db, sql, params);
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

const REF = "412345678901";

describe("UPI: customer submits, payment stays unverified until admin approval", () => {
  it("1-4. order placed, reference submitted, payment is 'submitted' — NOT paid", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    expect(await payOf(o.id)).toMatchObject({ payment_status: "pending", amount: price, payment_method: "upi" });
    expect(await orderOf(o.id)).toMatchObject({ order_status: "placed", payment_status: "pending" });

    const r = (await submit(o, REF, `${o.id}/shot.png`)).rows[0].r;
    expect(r.status).toBe("submitted");
    expect(await payOf(o.id)).toMatchObject({ payment_status: "submitted", transaction_reference: REF, payment_screenshot_path: `${o.id}/shot.png` });
    // A UTR is not proof: the order is neither paid nor confirmed.
    expect(await orderOf(o.id)).toMatchObject({ payment_status: "submitted", order_status: "placed" });
  });

  it("normalises the reference (trim + uppercase) and rejects malformed ones", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    expect((await submit(o, "  ab12cd34ef56  ")).rows[0].r.status).toBe("submitted");
    expect((await payOf(o.id)).transaction_reference).toBe("AB12CD34EF56");

    const o2 = await place("upi", variantId, price);
    for (const bad of ["", "123", "12 34 56 78", "abc-def-ghi-j", "x".repeat(40), "123'; drop table"]) {
      expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [o2.order_number, o2.public_token, bad])).toMatch(/invalid_reference/);
    }
  });

  it("12. duplicate submission is idempotent: no second payment record, no state change", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    const again = (await submit(o, REF)).rows[0].r;
    expect(again.status).toBe("already_submitted");
    expect(await count("payments")).toBe(1);
    expect(await count("orders")).toBe(1);
  });

  it("will not silently overwrite a different reference while under review", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [o.order_number, o.public_token, "999999999999"])).toMatch(/payment_under_review/);
    expect((await payOf(o.id)).transaction_reference).toBe(REF);
  });

  it("the same UTR cannot be claimed by two different orders", async () => {
    const { variantId, price } = await seedBasics(db, 9);
    const a = await place("upi", variantId, price);
    const b = await place("upi", variantId, price);
    await submit(a, REF);
    expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [b.order_number, b.public_token, REF])).toMatch(/reference_already_used/);
    expect((await payOf(b.id)).payment_status).toBe("pending");
  });

  it("needs the right order number AND token (guests can't touch other orders)", async () => {
    const { variantId, price } = await seedBasics(db, 9);
    const a = await place("upi", variantId, price);
    const b = await place("upi", variantId, price);
    expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [a.order_number, b.public_token, REF])).toMatch(/order_not_found/);
    expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [a.order_number, "0".repeat(64), REF])).toMatch(/order_not_found/);
  });

  it("is refused for COD orders and cancelled orders", async () => {
    const { variantId, price } = await seedBasics(db, 9);
    const cod = await place("cod", variantId, price);
    expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [cod.order_number, cod.public_token, REF])).toMatch(/not_a_upi_order/);
    const up = await place("upi", variantId, price);
    await admin(() => db.query("select public.admin_set_order_status($1,'cancelled')", [up.id]));
    expect(await failAs("service_role", null, "select public.submit_upi_payment($1,$2,$3)", [up.order_number, up.public_token, REF])).toMatch(/order_cancelled/);
  });
});

describe("UPI: admin verification", () => {
  it("5. approve: payment paid, verifier + time recorded, order confirmed, statuses consistent", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    const pay = await payOf(o.id);
    await admin(() => db.query("select public.admin_verify_payment($1)", [pay.id]));

    expect(await payOf(o.id)).toMatchObject({ payment_status: "paid", verified_by: ADMIN_ID });
    expect((await payOf(o.id)).verified_at).not.toBeNull();
    expect(await orderOf(o.id)).toMatchObject({ payment_status: "paid", order_status: "confirmed" });
    const a = await db.query<{ action: string }>("select action from public.order_audit where order_id=$1 order by created_at, action", [o.id]);
    expect(a.rows.map((r) => r.action)).toContain("payment_verified");
  });

  it("prevents duplicate verification", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    const pay = await payOf(o.id);
    await admin(() => db.query("select public.admin_verify_payment($1)", [pay.id]));
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_verify_payment($1)", [pay.id])).toMatch(/already_verified/);
  });

  it("cannot verify a payment nobody has submitted", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    const pay = await payOf(o.id);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_verify_payment($1)", [pay.id])).toMatch(/payment_not_submitted/);
    expect((await orderOf(o.id)).payment_status).toBe("pending");
  });

  it("6. reject: requires a reason, records admin + reason, order stays unpaid and unconfirmed", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    const pay = await payOf(o.id);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_reject_payment($1,$2)", [pay.id, "  "])).toMatch(/reason_required/);

    await admin(() => db.query("select public.admin_reject_payment($1,$2)", [pay.id, "No matching credit in bank"]));
    expect(await payOf(o.id)).toMatchObject({ payment_status: "rejected", rejection_reason: "No matching credit in bank", verified_by: ADMIN_ID });
    expect(await orderOf(o.id)).toMatchObject({ payment_status: "rejected", order_status: "placed" });
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_reject_payment($1,$2)", [pay.id, "again"])).toMatch(/payment_not_submitted/);
  });

  it("customer can resubmit a corrected reference after rejection; approval then works", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, "WRONG1234567");
    const pay = await payOf(o.id);
    await admin(() => db.query("select public.admin_reject_payment($1,$2)", [pay.id, "Wrong reference"]));

    const r = (await submit(o, REF)).rows[0].r;
    expect(r.status).toBe("submitted");
    expect(await payOf(o.id)).toMatchObject({ payment_status: "submitted", transaction_reference: REF, rejection_reason: null });
    expect(await count("payments")).toBe(1);

    await admin(() => db.query("select public.admin_verify_payment($1)", [pay.id]));
    expect((await orderOf(o.id)).payment_status).toBe("paid");
  });

  it("a rejected reference can be re-used by a legitimate order (only live claims conflict)", async () => {
    const { variantId, price } = await seedBasics(db, 9);
    const a = await place("upi", variantId, price);
    await submit(a, REF);
    await admin(async () => db.query("select public.admin_reject_payment($1,$2)", [(await payOf(a.id)).id, "Not mine"]));
    const b = await place("upi", variantId, price);
    expect((await submit(b, REF)).rows[0].r.status).toBe("submitted");
  });

  it("a UPI order cannot be fulfilled until the payment is verified", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_set_order_status($1,'confirmed')", [o.id])).toMatch(/payment_not_verified/);
    await submit(o, REF);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_set_order_status($1,'shipped')", [o.id])).toMatch(/payment_not_verified/);
    await admin(async () => db.query("select public.admin_verify_payment($1)", [(await payOf(o.id)).id]));
    await admin(() => db.query("select public.admin_set_order_status($1,'shipped')", [o.id]));
    expect((await orderOf(o.id)).order_status).toBe("shipped");
  });

  it("cannot approve a payment on a cancelled order", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    await admin(() => db.query("select public.admin_set_order_status($1,'cancelled')", [o.id]));
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_verify_payment($1)", [(await payOf(o.id)).id])).toMatch(/order_cancelled/);
  });
});

describe("Cash on delivery", () => {
  it("7-8. COD order is placed UNPAID and stays unpaid", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("cod", variantId, price);
    expect(await payOf(o.id)).toMatchObject({ payment_method: "cod", payment_status: "pending", transaction_reference: null });
    expect(await orderOf(o.id)).toMatchObject({ payment_status: "pending", order_status: "placed" });
  });

  it("9. admin marks COD collected only after dispatch, once, with audit trail", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("cod", variantId, price);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_mark_cod_paid($1)", [o.id])).toMatch(/cod_not_shipped/);

    for (const s of ["confirmed", "processing", "shipped"]) {
      await admin(() => db.query("select public.admin_set_order_status($1,$2)", [o.id, s]));
    }
    await admin(() => db.query("select public.admin_mark_cod_paid($1)", [o.id]));
    expect(await payOf(o.id)).toMatchObject({ payment_status: "paid", verified_by: ADMIN_ID });
    expect((await orderOf(o.id)).payment_status).toBe("paid");
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_mark_cod_paid($1)", [o.id])).toMatch(/already_paid/);
    const a = await db.query<{ action: string }>("select action from public.order_audit where order_id=$1", [o.id]);
    expect(a.rows.map((r) => r.action)).toContain("cod_collected");
  });

  it("COD collection can't be used on UPI orders, and UTR can't be submitted to COD", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_mark_cod_paid($1)", [o.id])).toMatch(/not_a_cod_order/);
  });

  it("verify/reject (UPI tools) refuse COD payments", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("cod", variantId, price);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_verify_payment($1)", [(await payOf(o.id)).id])).toMatch(/not_a_upi_payment/);
  });
});

describe("refunds, cancellation and consistency", () => {
  it("marks a paid payment refunded once", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    const pay = await payOf(o.id);
    await admin(() => db.query("select public.admin_verify_payment($1)", [pay.id]));
    await admin(() => db.query("select public.admin_mark_refunded($1)", [pay.id]));
    expect(await orderOf(o.id)).toMatchObject({ payment_status: "refunded" });
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_mark_refunded($1)", [pay.id])).toMatch(/already_refunded/);
  });

  it("only a PAID payment can be refunded", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    expect(await failAs("authenticated", ADMIN_ID, "select public.admin_mark_refunded($1)", [(await payOf(o.id)).id])).toMatch(/payment_not_paid/);
  });

  it("cancelling an order that already has money flags it for refund, then refunding clears the flag", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    const pay = await payOf(o.id);
    await admin(() => db.query("select public.admin_verify_payment($1)", [pay.id]));
    await admin(() => db.query("select public.admin_set_order_status($1,'cancelled')", [o.id]));
    expect(await orderOf(o.id)).toMatchObject({ order_status: "cancelled", needs_review: true, review_reason: "cancelled_with_payment" });
    expect(await stockOf(variantId)).toBe(5);
    await admin(() => db.query("select public.admin_mark_refunded($1)", [pay.id]));
    expect((await orderOf(o.id)).needs_review).toBe(false);
  });

  it("order.payment_status can never drift from payments.payment_status", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    // A direct write that disagrees with the payment record is blocked...
    expect(await failure(db, "update public.orders set payment_status='paid' where id=$1", [o.id])).toMatch(/payment_status_out_of_sync/);
    // ...and every legitimate transition keeps both in step.
    await submit(o, REF);
    await admin(async () => db.query("select public.admin_verify_payment($1)", [(await payOf(o.id)).id]));
    const rows = await db.query<{ same: boolean }>(
      "select (o.payment_status = p.payment_status) as same from public.orders o join public.payments p on p.order_id = o.id");
    expect(rows.rows.every((r) => r.same)).toBe(true);
  });
});

describe("stock reservation and expiry", () => {
  async function age(orderId: string) {
    await db.query("update public.orders set created_at = now() - interval '3 hours' where id=$1", [orderId]);
    return (await as(db, "service_role", null, () => db.query<{ n: number }>("select public.release_expired_reservations(120) as n"))).rows[0].n;
  }

  it("unpaid UPI orders expire and return stock — exactly once", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price, 2);
    expect(await stockOf(variantId)).toBe(3);
    expect(await age(o.id)).toBe(1);
    expect(await stockOf(variantId)).toBe(5);
    expect(await orderOf(o.id)).toMatchObject({ order_status: "cancelled", cancel_reason: "payment_window_expired" });
    expect(await age(o.id)).toBe(0);
    expect(await stockOf(variantId)).toBe(5);
  });

  it("never expires COD orders or UPI orders whose payment was submitted (owner may be verifying)", async () => {
    const { variantId, price } = await seedBasics(db, 9);
    const cod = await place("cod", variantId, price);
    const up = await place("upi", variantId, price);
    await submit(up, REF);
    await db.query("update public.orders set created_at = now() - interval '3 hours'");
    const n = (await as(db, "service_role", null, () => db.query<{ n: number }>("select public.release_expired_reservations(120) as n"))).rows[0].n;
    expect(n).toBe(0);
    expect((await orderOf(cod.id)).order_status).toBe("placed");
    expect((await orderOf(up.id)).order_status).toBe("placed");
  });
});

describe("authorisation (acceptance 10-11)", () => {
  it("anonymous and non-admin users cannot read payments or settings", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    await place("upi", variantId, price);
    await db.exec("set role anon");
    expect(await failure(db, "select * from public.payments")).toMatch(/permission denied/i);
    expect(await failure(db, "select * from public.payment_settings")).toMatch(/permission denied/i);
    await db.exec("reset role");
    for (const t of ["payments", "payment_settings"]) {
      const c = await as(db, "authenticated", USER_ID, async () => Number((await db.query<{ n: string }>(`select count(*)::text as n from public.${t}`)).rows[0].n));
      expect(c).toBe(0);
    }
  });

  it("non-admin users cannot call any payment admin function", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    const pid = (await payOf(o.id)).id;
    for (const [sql, p] of [
      ["select public.admin_verify_payment($1)", [pid]],
      ["select public.admin_reject_payment($1,'nope nope')", [pid]],
      ["select public.admin_mark_cod_paid($1)", [o.id]],
      ["select public.admin_mark_refunded($1)", [pid]],
    ] as [string, string[]][]) {
      expect(await failAs("authenticated", USER_ID, sql, p)).toMatch(/forbidden/);
    }
  });

  it("neither anon nor signed-in users can call the customer-submit function directly", async () => {
    await db.exec("set role anon");
    expect(await failure(db, "select public.submit_upi_payment('a','b','c')")).toMatch(/permission denied/i);
    await db.exec("reset role");
    await db.exec("set role authenticated");
    expect(await failure(db, "select public.submit_upi_payment('a','b','c')")).toMatch(/permission denied/i);
    await db.exec("reset role");
  });

  it("admin cannot write payments or settings with raw SQL — only the audited functions; settings are admin-updatable", async () => {
    const { variantId, price } = await seedBasics(db, 5);
    const o = await place("upi", variantId, price);
    await submit(o, REF);
    expect(await failAs("authenticated", ADMIN_ID, "update public.payments set payment_status='paid' where order_id=$1", [o.id])).toMatch(/permission denied/i);
    const r = await admin(() => db.query("update public.payment_settings set instructions='Pay then submit UTR'"));
    expect(r.affectedRows).toBe(1);
    const r2 = await as(db, "authenticated", USER_ID, () => db.query("update public.payment_settings set instructions='hacked'"));
    expect(r2.affectedRows).toBe(0);
  });
});

describe("payment settings validation", () => {
  it("UPI cannot be enabled without a UPI ID and business name", async () => {
    await db.exec("update public.payment_settings set upi_id=null, business_name=null, upi_enabled=false");
    expect(await failure(db, "update public.payment_settings set upi_enabled=true")).toMatch(/check|violat/i);
  });
  it("rejects malformed UPI IDs", async () => {
    for (const bad of ["nohandle", "a@b", "has space@okbank", "x@@bank", "@bank"]) {
      expect(await failure(db, "update public.payment_settings set upi_id=$1", [bad])).toMatch(/check|violat/i);
    }
    await db.exec("update public.payment_settings set upi_id='shop.name-1@okhdfcbank'");
  });
  it("the settings table holds exactly one row", async () => {
    expect(await count("payment_settings")).toBe(1);
    expect(await failure(db, "insert into public.payment_settings(id) values (false)")).toMatch(/check|violat/i);
  });
});
