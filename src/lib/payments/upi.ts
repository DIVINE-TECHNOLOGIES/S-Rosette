/** Pure UPI helpers (no I/O) so they can be unit-tested. */

/** name@handle. Mirrors the database CHECK on payment_settings.upi_id. */
const VPA = /^[a-zA-Z0-9._-]{2,255}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

export function isValidUpiId(v: string): boolean {
  return VPA.test(v);
}

/** Integer paise → "499.00" (UPI expects rupees with 2 decimals; never floats). */
export function paiseToUpiAmount(paise: number): string {
  if (!Number.isInteger(paise) || paise < 0) throw new Error("invalid amount");
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, "0")}`;
}

/**
 * upi://pay?pa=<VPA>&pn=<name>&am=<amount>&cu=INR&tn=<order id>
 * A QR code or intent link starts a payment but gives NO confirmation: the owner
 * must still verify the credit manually.
 */
export function buildUpiUri(args: {
  upiId: string;
  businessName: string;
  amountPaise: number;
  orderNumber: string;
}): string {
  if (!isValidUpiId(args.upiId)) throw new Error("invalid UPI ID");
  const params = new URLSearchParams();
  params.set("pa", args.upiId);
  params.set("pn", args.businessName);
  params.set("am", paiseToUpiAmount(args.amountPaise));
  params.set("cu", "INR");
  params.set("tn", args.orderNumber);
  // URLSearchParams encodes spaces as "+"; UPI apps expect %20.
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}
