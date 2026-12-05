import { clientIp, json } from "@/lib/request";
import { allow } from "@/lib/supabase/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { SCREENSHOT_MAX_BYTES } from "@/lib/payments/image";
import { submitUpiPayment } from "@/services/payments";

export const dynamic = "force-dynamic";

/** POST /api/payments/upi/submit — customer submits their UTR (+ optional screenshot).
 *  This NEVER marks the order paid; it only moves the payment to "submitted" for review. */
export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ ok: false, code: "store_not_configured", message: "The store isn't accepting payments yet." }, 503);
  }
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > SCREENSHOT_MAX_BYTES + 100_000) {
    return json({ ok: false, code: "file_too_large", message: "The screenshot must be 5 MB or smaller." }, 413);
  }
  if (!(await allow(`upi-submit:${clientIp(req)}`, 20, 600))) {
    return json({ ok: false, code: "rate_limited", message: "Too many attempts. Please wait a few minutes." }, 429);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ ok: false, code: "bad_request", message: "Invalid request." }, 400);
  }
  const file = form.get("screenshot");
  const result = await submitUpiPayment({
    orderNumber: String(form.get("orderNumber") ?? ""),
    token: String(form.get("token") ?? ""),
    reference: String(form.get("reference") ?? ""),
    screenshot: file instanceof File ? file : null,
  });
  return result.ok
    ? json({ ok: true, status: result.status })
    : json({ ok: false, code: result.code, message: result.message }, result.status);
}
