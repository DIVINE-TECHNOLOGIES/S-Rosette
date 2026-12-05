import { requireAdminApi } from "@/lib/admin/api-auth";
import { json } from "@/lib/request";
import { rejectPayment } from "@/services/payments";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** POST /api/admin/payments/:id/reject  { reason } — admin rejects a submission. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  if (!UUID.test(id)) return json({ ok: false, code: "bad_id" }, 400);
  const body = (await req.json().catch(() => ({}))) as { reason?: unknown };
  const r = await rejectPayment(auth.supabase, id, typeof body.reason === "string" ? body.reason : "");
  return r.ok ? json({ ok: true }) : json({ ok: false, code: r.code, message: r.message }, r.status);
}
