import { json } from "@/lib/request";
import { verifyWebhookSignature } from "@/lib/razorpay/signature";
import { createServiceClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PaymentEntity = { id: string; order_id?: string; amount: number; status: string };
type RefundEntity = { id: string; payment_id: string; amount: number };
type WebhookBody = {
  event: string;
  payload?: {
    payment?: { entity?: PaymentEntity };
    refund?: { entity?: RefundEntity };
  };
};

export async function POST(req: Request) {
  // Raw text FIRST: the signature covers the exact bytes Razorpay sent.
  const raw = await req.text();
  const ok = verifyWebhookSignature({
    rawBody: raw,
    signature: req.headers.get("x-razorpay-signature"),
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? "",
  });
  if (!ok) return json({ ok: false }, 400);

  let body: WebhookBody;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false }, 400);
  }

  const eventId = req.headers.get("x-razorpay-event-id");
  if (!eventId) return json({ ok: false, code: "missing_event_id" }, 400);

  // Created lazily: events we don't handle are acknowledged without touching the DB.
  const getDb = () => createServiceClient();
  const payment = body.payload?.payment?.entity;
  // Store only what we need — never the full payload (card/UPI/contact data).
  const summary = { event: body.event, payment_id: payment?.id ?? null, status: payment?.status ?? null };

  let error: { code?: string } | null = null;

  switch (body.event) {
    case "payment.captured":
    case "order.paid": {
      if (payment?.order_id && payment.status === "captured") {
        ({ error } = await getDb().rpc("record_payment_captured", {
          p_razorpay_order_id: payment.order_id,
          p_razorpay_payment_id: payment.id,
          p_amount: payment.amount,
          p_event_id: eventId,
          p_event_type: body.event,
          p_summary: summary,
        }));
      }
      break;
    }
    case "payment.failed": {
      if (payment?.order_id) {
        ({ error } = await getDb().rpc("record_payment_failed", {
          p_razorpay_order_id: payment.order_id,
          p_event_id: eventId,
          p_event_type: body.event,
          p_summary: summary,
        }));
      }
      break;
    }
    case "refund.processed": {
      const refund = body.payload?.refund?.entity;
      if (refund) {
        ({ error } = await getDb().rpc("record_payment_refunded", {
          p_razorpay_payment_id: refund.payment_id,
          p_amount: refund.amount,
          p_event_id: eventId,
          p_event_type: body.event,
          p_summary: { event: body.event, refund_id: refund.id },
        }));
      }
      break;
    }
    default:
      break; // Unhandled event types are acknowledged so Razorpay stops retrying.
  }

  // A 5xx makes Razorpay retry; the DB functions are idempotent so retries are safe.
  if (error) {
    console.error("webhook processing failed", body.event, error.code);
    return json({ ok: false }, 500);
  }
  return json({ ok: true });
}
