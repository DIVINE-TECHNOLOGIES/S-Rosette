import { requireAdminApi } from "@/lib/admin/api-auth";
import { json } from "@/lib/request";
import { verifyPayment } from "@/services/payments";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /api/admin/payments/:id/verify — admin approves a submitted UPI payment. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  if (!UUID.test(id)) return json({ ok: false, code: "bad_id" }, 400);
  const r = await verifyPayment(auth.supabase, id);
  return r.ok ? json({ ok: true }) : json({ ok: false, code: r.code, message: r.message }, r.status);
}
