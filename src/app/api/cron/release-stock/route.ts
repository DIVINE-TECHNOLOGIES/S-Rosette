import { timingSafeEqual } from "node:crypto";
import { json } from "@/lib/request";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Returns stock held by UPI orders that never got a payment reference within 2 hours.
 * Protected by CRON_SECRET (Vercel Cron sends it as a Bearer token).
 * Stock is also released opportunistically inside create_order, so this is a
 * safety net, not the only mechanism.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret ?? ""}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return json({ ok: false }, 401);

  const { data, error } = await createServiceClient().rpc("release_expired_reservations", { p_minutes: 120 });
  return error ? json({ ok: false }, 500) : json({ ok: true, released: data });
}
