import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ADMIN_ID, USER_ID, as, createDb, createOrderSql, failure, seedBasics } from "./harness";

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
}, 60_000);
beforeEach(() => db.exec("begin"));
afterEach(() => db.exec("rollback"));

async function setup() {
  const b = await seedBasics(db, 5);
  const q = createOrderSql("rls-key-000000001", "cod", [{ variant_id: b.variantId, quantity: 1, unit_price: b.price }]);
  const o = (await as(db, "service_role", null, () => db.query<{ r: { id: string } }>(q.sql, q.params))).rows[0].r;
  return { ...b, orderId: o.id };
}

const count = async (role: "anon" | "authenticated", uid: string | null, table: string) =>
  as(db, role, uid, async () => Number((await db.query<{ n: string }>(`select count(*)::text as n from public.${table}`)).rows[0].n));

describe("public (anon) access", () => {
  it.each(["orders", "order_items", "customers", "payment_events", "order_audit", "profiles", "rate_limits"])(
    "cannot read %s",
    async (table) => {
      await setup();
      await db.exec("set role anon");
      const msg = await failure(db, `select * from public.${table}`);
      await db.exec("reset role");
      expect(msg).toMatch(/permission denied/i);
    },
  );

  it("reads only published products and active variants", async () => {
    const { productId } = await setup();
    expect(await count("anon", null, "products")).toBe(1);
    await db.query("update public.products set is_published=false where id=$1", [productId]);
    expect(await count("anon", null, "products")).toBe(0);
    expect(await count("anon", null, "product_variants")).toBe(0);
    expect(await count("anon", null, "product_images")).toBe(0);
  });

  it("hides archived products", async () => {
    const { productId } = await setup();
    await db.query("update public.products set is_published=false, is_archived=true where id=$1", [productId]);
    expect(await count("anon", null, "products")).toBe(0);
  });

  it("cannot write catalogue data", async () => {
    await setup();
    await db.exec("set role anon");
    expect(await failure(db, "update public.products set price = 1")).toMatch(/permission denied/i);
    expect(await failure(db, "insert into public.collections(name,slug) values ('x','x')")).toMatch(/permission denied/i);
    await db.exec("reset role");
  });

  it.each([
    ["create_order", "select public.create_order('k','cod','{}','{}','[]',0,0)"],
    ["record_payment_captured", "select public.record_payment_captured('a','b',1,'e','t')"],
    ["release_expired_reservations", "select public.release_expired_reservations(30)"],
    ["rate_limit_hit", "select public.rate_limit_hit('k',1,1)"],
  ])("cannot call server-only function %s", async (_n, sql) => {
    await db.exec("set role anon");
    const msg = await failure(db, sql);
    await db.exec("reset role");
    expect(msg).toMatch(/permission denied/i);
  });

  it("signed-in non-admins also cannot call server-only functions", async () => {
    await db.exec("set role authenticated");
    const msg = await failure(db, "select public.record_payment_captured('a','b',1,'e','t')");
    await db.exec("reset role");
    expect(msg).toMatch(/permission denied/i);
  });
});

describe("signed-in non-admin", () => {
  it("sees no orders, customers or payment data", async () => {
    await setup();
    for (const t of ["orders", "order_items", "customers", "payment_events", "order_audit"]) {
      expect(await count("authenticated", USER_ID, t)).toBe(0);
    }
  });

  it("cannot write catalogue data (policy blocks, not just UI)", async () => {
    const { productId } = await setup();
    const r = await as(db, "authenticated", USER_ID, () => db.query("update public.products set price = 1 where id=$1", [productId]));
    expect(r.affectedRows).toBe(0);
    const p = await db.query<{ price: number }>("select price from public.products where id=$1", [productId]);
    expect(p.rows[0].price).toBe(49900);
  });

  it("cannot make themselves an admin", async () => {
    await setup();
    await db.exec("set role authenticated");
    const msg = await failure(db, "insert into public.profiles(id, role) values ($1,'admin')", [USER_ID]);
    await db.exec("reset role");
    expect(msg).toMatch(/permission denied/i);
  });

  it("cannot use admin order functions", async () => {
    const { orderId } = await setup();
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [USER_ID]);
    for (const sql of [
      "select public.admin_set_order_status($1,'shipped')",
      "select public.admin_record_cod_collection($1)",
      "select public.admin_set_order_note($1,'x')",
    ]) {
      expect(await failure(db, sql, [orderId])).toMatch(/forbidden/);
    }
    await db.exec("reset role");
  });
});

describe("admin", () => {
  it("can read orders and manage products", async () => {
    const { productId } = await setup();
    expect(await count("authenticated", ADMIN_ID, "orders")).toBe(1);
    expect(await count("authenticated", ADMIN_ID, "customers")).toBe(1);
    const r = await as(db, "authenticated", ADMIN_ID, () => db.query("update public.products set price = 55000 where id=$1", [productId]));
    expect(r.affectedRows).toBe(1);
  });

  it("cannot write orders directly — only through the audited functions", async () => {
    const { orderId } = await setup();
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN_ID]);
    const msg = await failure(db, "update public.orders set payment_status='captured' where id=$1", [orderId]);
    await db.exec("reset role");
    expect(msg).toMatch(/permission denied/i);
  });
});

describe("admin order operations", () => {
  const admin = <T>(fn: () => Promise<T>) => as(db, "authenticated", ADMIN_ID, fn);
  const get = async (id: string) => (await db.query<Record<string, unknown>>("select * from public.orders where id=$1", [id])).rows[0];

  it("updates fulfilment status with an audit trail", async () => {
    const { orderId } = await setup();
    await admin(() => db.query("select public.admin_set_order_status($1,'confirmed')", [orderId]));
    await admin(() => db.query("select public.admin_set_order_status($1,'shipped')", [orderId]));
    expect((await get(orderId)).order_status).toBe("shipped");
    const a = await db.query<{ n: string }>("select count(*)::text as n from public.order_audit where order_id=$1 and action='status_changed'", [orderId]);
    expect(Number(a.rows[0].n)).toBe(2);
  });

  it("cannot fulfil an online order whose payment is not captured", async () => {
    const b = await seedBasics(db, 5);
    const q = createOrderSql("rls-key-000000002", "razorpay", [{ variant_id: b.variantId, quantity: 1, unit_price: b.price }]);
    const o = (await as(db, "service_role", null, () => db.query<{ r: { id: string } }>(q.sql, q.params))).rows[0].r;
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN_ID]);
    const msg = await failure(db, "select public.admin_set_order_status($1,'confirmed')", [o.id]);
    await db.exec("reset role");
    expect(msg).toMatch(/payment_not_captured/);
  });

  it("cancelling returns stock exactly once", async () => {
    const { orderId, variantId } = await setup();
    const stock = async () => (await db.query<{ s: number }>("select stock_quantity as s from public.product_variants where id=$1", [variantId])).rows[0].s;
    expect(await stock()).toBe(4);
    await admin(() => db.query("select public.admin_set_order_status($1,'cancelled')", [orderId]));
    expect(await stock()).toBe(5);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN_ID]);
    expect(await failure(db, "select public.admin_set_order_status($1,'cancelled')", [orderId])).toMatch(/order_cancelled/);
    await db.exec("reset role");
    expect(await stock()).toBe(5);
  });

  it("records COD collection once and never labels it as a gateway capture", async () => {
    const { orderId } = await setup();
    await admin(() => db.query("select public.admin_record_cod_collection($1)", [orderId]));
    const o = await get(orderId);
    expect(o).toMatchObject({ payment_status: "captured", payment_method: "cod", razorpay_payment_id: null, cod_collected_by: ADMIN_ID });
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN_ID]);
    expect(await failure(db, "select public.admin_record_cod_collection($1)", [orderId])).toMatch(/cod_already_recorded/);
    await db.exec("reset role");
  });

  it("refuses COD collection on an online order", async () => {
    const b = await seedBasics(db, 5);
    const q = createOrderSql("rls-key-000000003", "razorpay", [{ variant_id: b.variantId, quantity: 1, unit_price: b.price }]);
    const o = (await as(db, "service_role", null, () => db.query<{ r: { id: string } }>(q.sql, q.params))).rows[0].r;
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ADMIN_ID]);
    expect(await failure(db, "select public.admin_record_cod_collection($1)", [o.id])).toMatch(/not_a_cod_order/);
    await db.exec("reset role");
  });
});

describe("catalogue constraints", () => {
  it("blocks publishing without a primary image", async () => {
    await db.query("insert into public.products(name, slug, price) values ('X','x',100)");
    const msg = await failure(db, "update public.products set is_published = true where slug='x'");
    expect(msg).toMatch(/publish_requires_primary_image/);
  });

  it("rejects non-positive prices, negative stock and duplicate slugs/SKUs", async () => {
    const { productId } = await seedBasics(db, 5);
    expect(await failure(db, "insert into public.products(name,slug,price) values ('a','a-1',0)")).toMatch(/check|violat/i);
    expect(await failure(db, "insert into public.product_variants(product_id,phone_model,stock_quantity) values ($1,'M',-1)", [productId])).toMatch(/check|violat/i);
    expect(await failure(db, "insert into public.products(name,slug,price) values ('b','case-a',100)")).toMatch(/unique|duplicate/i);
    expect(await failure(db, "insert into public.product_variants(product_id,phone_model,sku) values ($1,'Other','SKU-A')", [productId])).toMatch(/unique|duplicate/i);
  });
});
