/**
 * Test harness: runs the REAL migrations against a real Postgres (PGlite — Postgres
 * compiled to WASM) with minimal stand-ins for the parts of Supabase that live
 * outside our migrations (roles, auth.uid(), storage tables).
 *
 * Limitation: PGlite is a single connection, so it validates the SQL logic,
 * constraints, privileges and RLS — but cannot exercise true concurrent row-lock
 * contention between simultaneous transactions.
 */
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../supabase/migrations");

const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  -- Supabase grants new public objects to these roles by default.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text, name text
  );
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role;
  grant all on storage.objects, storage.buckets to authenticated, service_role;
`;

export async function createDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    try {
      await db.exec(readFileSync(path.join(MIGRATIONS, f), "utf8"));
    } catch (e) {
      throw new Error(`Migration ${f} failed: ${(e as Error).message}`);
    }
  }
  return db;
}

export type Role = "anon" | "authenticated" | "service_role" | "postgres";

/** Run `fn` as a given Supabase role (and optional signed-in user id). */
export async function as<T>(
  db: PGlite,
  role: Role,
  userId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  if (role !== "postgres") await db.exec(`set role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId ?? ""]);
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
  }
}

/**
 * Expect a SQL call to fail; return the Postgres error message. Uses a savepoint
 * so the surrounding test transaction stays usable for follow-up assertions.
 */
export async function failure(db: PGlite, sql: string, params: unknown[] = []): Promise<string> {
  await db.exec("savepoint expect_failure");
  try {
    await db.query(sql, params);
  } catch (e) {
    await db.exec("rollback to savepoint expect_failure");
    return (e as Error).message;
  }
  await db.exec("release savepoint expect_failure");
  throw new Error("expected the query to fail, but it succeeded");
}

export const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
export const USER_ID = "22222222-2222-4222-8222-222222222222";

/** Create the admin + a non-admin user, one product (stock given) and return ids. */
export async function seedBasics(db: PGlite, stock = 5, price = 49900) {
  await db.query("insert into auth.users(id, email) values ($1,'admin@x.test'), ($2,'user@x.test')", [ADMIN_ID, USER_ID]);
  await db.query("insert into public.profiles(id, role) values ($1,'admin')", [ADMIN_ID]);

  const prod = await db.query<{ id: string }>(
    `insert into public.products(name, slug, price) values ('Case A','case-a',$1) returning id`,
    [price],
  );
  const productId = prod.rows[0].id;
  await db.query(`insert into public.product_images(product_id, storage_path, is_primary) values ($1,'/p.svg',true)`, [productId]);
  await db.query(`update public.products set is_published = true where id = $1`, [productId]);
  const v = await db.query<{ id: string }>(
    `insert into public.product_variants(product_id, phone_model, sku, stock_quantity)
     values ($1,'iPhone 15','SKU-A',$2) returning id`,
    [productId, stock],
  );
  // Owner has configured UPI (COD is on by default).
  await db.exec(`update public.payment_settings set upi_id='shop@okbank', business_name='S.Rosette', upi_enabled=true`);
  return { productId, variantId: v.rows[0].id, price };
}

export const customer = { name: "Asha Rao", phone: "9876543210", email: "a@b.co" };
export const address = { line1: "12 Rose Lane", line2: "", landmark: "", city: "Delhi", state: "Delhi", pin: "110001" };

export function createOrderSql(
  key: string,
  method: "cod" | "upi",
  lines: { variant_id: string; quantity: number; unit_price: number }[],
  shipping = 0,
  codFee = 0,
) {
  return {
    sql: `select public.create_order($1,$2,$3::jsonb,$4::jsonb,$5::jsonb,$6,$7) as r`,
    params: [key, method, JSON.stringify(customer), JSON.stringify(address), JSON.stringify(lines), shipping, codFee],
  };
}
