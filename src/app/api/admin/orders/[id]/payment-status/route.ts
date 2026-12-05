import { requireAdminApi } from "@/lib/admin/api-auth";
import { json } from "@/lib/request";
import { markCodPaid, markRefunded } from "@/services/payments";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PATCH /api/admin/orders/:id/payment-status  { paymentStatus: "paid" | "refunded" }
 *  - "paid": COD only — records that the cash was actually collected.
 *    (UPI payments are approved through /payments/:id/verify after checking the bank.)
 *  - "refunded": records that a refund was made outside the site.
 * Any other value, including anything the browser might invent, is refused.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  if (!UUID.test(id)) return json({ ok: false, code: "bad_id" }, 400);
  const body = (await req.json().catch(() => ({}))) as { paymentStatus?: unknown };

  if (body.paymentStatus === "paid") {
    const r = await markCodPaid(auth.supabase, id);
    return r.ok ? json({ ok: true }) : json({ ok: false, code: r.code, message: r.message }, r.status);
  }
  if (body.paymentStatus === "refunded") {
    const { data: pay } = await auth.supabase.from("payments").select("id").eq("order_id", id).maybeSingle();
    if (!pay) return json({ ok: false, code: "payment_not_found" }, 404);
    const r = await markRefunded(auth.supabase, pay.id);
    return r.ok ? json({ ok: true }) : json({ ok: false, code: r.code, message: r.message }, r.status);
  }
  return json({ ok: false, code: "invalid_payment_status", message: "paymentStatus must be \"paid\" or \"refunded\"." }, 400);
}
