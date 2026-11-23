import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqualHex(expectedHex: string, givenHex: string): boolean {
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(givenHex, "utf8");
  // timingSafeEqual throws on unequal lengths, so compare lengths first.
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Standard Checkout signature: HMAC-SHA256 of `${order_id}|${payment_id}` with
 * the Key SECRET. The order id must be the one stored on OUR server.
 */
export function verifyPaymentSignature(args: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!args.keySecret || !args.signature) return false;
  const expected = createHmac("sha256", args.keySecret)
    .update(`${args.orderId}|${args.paymentId}`)
    .digest("hex");
  return safeEqualHex(expected, args.signature);
}

/**
 * Webhook signature: HMAC-SHA256 of the EXACT raw request body with the webhook
 * secret. Never re-serialise parsed JSON before verifying.
 */
export function verifyWebhookSignature(args: {
  rawBody: string;
  signature: string | null;
  webhookSecret: string;
}): boolean {
  if (!args.webhookSecret || !args.signature) return false;
  const expected = createHmac("sha256", args.webhookSecret)
    .update(args.rawBody)
    .digest("hex");
  return safeEqualHex(expected, args.signature);
}
