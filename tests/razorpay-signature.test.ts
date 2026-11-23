import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyPaymentSignature, verifyWebhookSignature } from "@/lib/razorpay/signature";

const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

describe("verifyPaymentSignature", () => {
  const secret = "test_key_secret";
  const good = hmac(secret, "order_A|pay_B");

  it("accepts a valid signature", () => {
    expect(verifyPaymentSignature({ orderId: "order_A", paymentId: "pay_B", signature: good, keySecret: secret })).toBe(true);
  });
  it("rejects a tampered payment id, order id, or secret", () => {
    expect(verifyPaymentSignature({ orderId: "order_A", paymentId: "pay_X", signature: good, keySecret: secret })).toBe(false);
    expect(verifyPaymentSignature({ orderId: "order_X", paymentId: "pay_B", signature: good, keySecret: secret })).toBe(false);
    expect(verifyPaymentSignature({ orderId: "order_A", paymentId: "pay_B", signature: good, keySecret: "other" })).toBe(false);
  });
  it("rejects malformed, empty and wrong-length signatures without throwing", () => {
    for (const signature of ["", "abc", good + "00", "z".repeat(64)]) {
      expect(verifyPaymentSignature({ orderId: "order_A", paymentId: "pay_B", signature, keySecret: secret })).toBe(false);
    }
  });
  it("rejects when no secret is configured", () => {
    expect(verifyPaymentSignature({ orderId: "order_A", paymentId: "pay_B", signature: hmac("", "order_A|pay_B"), keySecret: "" })).toBe(false);
  });
});

describe("verifyWebhookSignature", () => {
  const secret = "whsec_test";
  const body = '{"event":"payment.captured","payload":{"x": 1}}';

  it("accepts the exact raw body", () => {
    expect(verifyWebhookSignature({ rawBody: body, signature: hmac(secret, body), webhookSecret: secret })).toBe(true);
  });
  it("rejects a re-serialised body (whitespace differs) — raw bytes matter", () => {
    const reserialised = JSON.stringify(JSON.parse(body));
    expect(reserialised).not.toBe(body);
    expect(verifyWebhookSignature({ rawBody: reserialised, signature: hmac(secret, body), webhookSecret: secret })).toBe(false);
  });
  it("rejects missing signature, wrong secret and edited body", () => {
    expect(verifyWebhookSignature({ rawBody: body, signature: null, webhookSecret: secret })).toBe(false);
    expect(verifyWebhookSignature({ rawBody: body, signature: hmac("nope", body), webhookSecret: secret })).toBe(false);
    expect(verifyWebhookSignature({ rawBody: body + " ", signature: hmac(secret, body), webhookSecret: secret })).toBe(false);
  });
  it("rejects everything if the webhook secret is unset", () => {
    expect(verifyWebhookSignature({ rawBody: body, signature: hmac("", body), webhookSecret: "" })).toBe(false);
  });
});
