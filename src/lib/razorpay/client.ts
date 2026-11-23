import "server-only";
import Razorpay from "razorpay";

export function razorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

/**
 * The mock adapter is a development convenience ONLY. It is hard-disabled in
 * production builds and whenever real Razorpay keys are present, so it can never
 * be mistaken for (or substituted by) a real payment.
 */
export function mockPaymentsEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.MOCK_PAYMENTS === "true" &&
    !razorpayConfigured()
  );
}

export function getRazorpay() {
  if (!razorpayConfigured()) throw new Error("Razorpay is not configured");
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID!,
    key_secret: process.env.RAZORPAY_KEY_SECRET!,
  });
}
