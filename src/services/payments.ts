import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SCREENSHOT_MAX_BYTES, sniffImage } from "@/lib/payments/image";
import { createServiceClient } from "@/lib/supabase/admin";
import { upiReferenceSchema } from "@/lib/validation/checkout";

export const SCREENSHOT_BUCKET = "payment-screenshots";

export type Outcome = { ok: true; status?: string } | { ok: false; status: number; code: string; message: string };

/** Stable DB error codes → HTTP status + a message that is safe to show. */
const ERRORS: Record<string, [number, string]> = {
  forbidden: [403, "You don't have permission to do that."],
  payment_not_found: [404, "Payment not found."],
  order_not_found: [404, "Order not found."],
  already_verified: [409, "This payment has already been verified."],
  payment_not_submitted: [409, "No payment reference has been submitted for this order yet, or it was already reviewed."],
  order_cancelled: [409, "This order is cancelled."],
  not_a_upi_payment: [409, "This is not a UPI payment."],
  not_a_upi_order: [409, "This order isn't a UPI order."],
  not_a_cod_order: [409, "Only cash-on-delivery orders can be marked collected."],
  reason_required: [400, "Please enter a reason (3–500 characters)."],
  already_paid: [409, "This order is already paid."],
  payment_not_pending: [409, "This payment is not awaiting collection."],
  cod_not_shipped: [409, "Mark the order as shipped before recording the cash collected."],
  already_refunded: [409, "This payment is already marked refunded."],
  payment_not_paid: [409, "Only a paid payment can be marked refunded."],
  payment_not_verified: [409, "A UPI order can't be fulfilled until its payment is verified."],
  order_refunded: [409, "This order has been refunded."],
  invalid_status: [400, "Invalid status."],
  invalid_reference: [400, "Enter the UTR / reference number from your UPI app (8–30 letters or digits)."],
  payment_under_review: [409, "Your payment is already being verified. Please contact us if the reference was wrong."],
  reference_already_used: [409, "That reference number has already been used for another order. Check it and try again, or contact us."],
  payment_method_disabled: [409, "That payment method isn't available right now."],
};

export function mapDbError(message: string): Extract<Outcome, { ok: false }> {
  for (const [code, [status, msg]] of Object.entries(ERRORS)) {
    if (message.includes(code)) return { ok: false, status, code, message: msg };
  }
  return { ok: false, status: 500, code: "server_error", message: "Something went wrong. Please try again." };
}

/* ------------------------------------------------ admin (acts as the admin) */
// These run with the signed-in admin's own session. The SQL functions re-check
// is_admin(), so a non-admin session fails here even if a route guard were missed.
async function rpc(db: SupabaseClient, fn: string, args: Record<string, unknown>): Promise<Outcome> {
  const { error } = await db.rpc(fn, args);
  if (error) {
    const mapped = mapDbError(error.message);
    if (mapped.code === "server_error") console.error(`${fn} failed`, error.code);
    return mapped;
  }
  return { ok: true };
}

export const verifyPayment = (db: SupabaseClient, paymentId: string) =>
  rpc(db, "admin_verify_payment", { p_payment_id: paymentId });
export const rejectPayment = (db: SupabaseClient, paymentId: string, reason: string) =>
  rpc(db, "admin_reject_payment", { p_payment_id: paymentId, p_reason: reason });
export const markCodPaid = (db: SupabaseClient, orderId: string) =>
  rpc(db, "admin_mark_cod_paid", { p_order_id: orderId });
export const markRefunded = (db: SupabaseClient, paymentId: string) =>
  rpc(db, "admin_mark_refunded", { p_payment_id: paymentId });

/* ------------------------------------------ customer: submit UTR (+ image) */
export async function submitUpiPayment(args: {
  orderNumber: string;
  token: string;
  reference: string;
  screenshot: File | null;
}): Promise<Outcome> {
  if (!/^ORD-\d{6,}$/.test(args.orderNumber) || !/^[a-f0-9]{64}$/.test(args.token)) {
    return mapDbError("order_not_found");
  }
  const ref = upiReferenceSchema.safeParse(args.reference);
  if (!ref.success) return mapDbError("invalid_reference");

  const db = createServiceClient();
  const { data: order } = await db
    .from("orders").select("id")
    .eq("order_number", args.orderNumber).eq("public_token", args.token).maybeSingle();
  if (!order) return mapDbError("order_not_found");

  let uploadedPath: string | null = null;
  if (args.screenshot && args.screenshot.size > 0) {
    if (args.screenshot.size > SCREENSHOT_MAX_BYTES) {
      return { ok: false, status: 413, code: "file_too_large", message: "The screenshot must be 5 MB or smaller." };
    }
    const bytes = new Uint8Array(await args.screenshot.arrayBuffer());
    const kind = sniffImage(bytes); // trust the content, not the filename/type
    if (!kind) {
      return { ok: false, status: 415, code: "bad_file_type", message: "The screenshot must be a JPEG, PNG or WebP image." };
    }
    // Unguessable path inside a PRIVATE bucket; the filename is never user-controlled.
    uploadedPath = `${order.id}/${randomUUID()}.${kind.ext}`;
    const { error: upErr } = await db.storage.from(SCREENSHOT_BUCKET).upload(uploadedPath, bytes, { contentType: kind.mime });
    if (upErr) {
      console.error("screenshot upload failed", upErr.message);
      return { ok: false, status: 502, code: "upload_failed", message: "We couldn't upload the screenshot. Please try again, or submit without it." };
    }
  }

  const { data, error } = await db.rpc("submit_upi_payment", {
    p_order_number: args.orderNumber,
    p_token: args.token,
    p_reference: ref.data,
    p_screenshot_path: uploadedPath,
  });
  if (error) {
    if (uploadedPath) await db.storage.from(SCREENSHOT_BUCKET).remove([uploadedPath]);
    const mapped = mapDbError(error.message);
    if (mapped.code === "server_error") console.error("submit_upi_payment failed", error.code);
    return mapped;
  }

  const res = data as { status: string; previous_screenshot_path: string | null };
  // Tidy up files that are no longer referenced by the payment record.
  const stale = res.status === "already_submitted" ? uploadedPath : res.previous_screenshot_path;
  if (stale && stale !== uploadedPath) await db.storage.from(SCREENSHOT_BUCKET).remove([stale]);
  else if (stale && res.status === "already_submitted") await db.storage.from(SCREENSHOT_BUCKET).remove([stale]);

  return { ok: true, status: res.status };
}

/** Short-lived signed URLs so admins can view private screenshots. Call only after requireAdmin(). */
export async function signedScreenshotUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return {};
  const { data } = await createServiceClient().storage.from(SCREENSHOT_BUCKET).createSignedUrls(unique, 300);
  const out: Record<string, string> = {};
  for (const r of data ?? []) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  return out;
}
