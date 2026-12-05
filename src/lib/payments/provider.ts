/**
 * Payment provider architecture.
 *
 * Checkout and the order pages only talk to this interface, never to a specific
 * payment method. Today there are two providers (manual UPI, COD). To add a
 * gateway later (Razorpay, Cashfree, ...):
 *   1. add a provider implementing PaymentProvider (e.g. RazorpayProvider);
 *   2. add a new `PaymentInstructions` kind for what the customer must do;
 *   3. register it in PROVIDERS and extend PaymentMethod + the DB CHECK constraints;
 *   4. add its verified-payment webhook calling a SQL function like admin_verify_payment.
 * No gateway is integrated in this release.
 */
import "server-only";
import { buildUpiUri } from "@/lib/payments/upi";
import { renderQrDataUrl } from "@/lib/payments/qr";
import type { PaymentMethod } from "@/types";

export type PaymentSettings = {
  upiEnabled: boolean;
  codEnabled: boolean;
  upiId: string | null;
  businessName: string | null;
  qrImageUrl: string | null;
  instructions: string | null;
};

export type PaymentInstructions =
  | {
      kind: "upi";
      upiId: string;
      businessName: string;
      /** upi://pay link (opens a UPI app on a phone). Does NOT confirm payment. */
      uri: string;
      /** QR image of `uri` including the exact amount and order id. */
      qrDataUrl: string;
      /** Owner's own static QR, if they uploaded one. */
      ownerQrUrl: string | null;
      instructions: string | null;
    }
  | { kind: "cod"; note: string };

export interface PaymentProvider {
  readonly method: PaymentMethod;
  readonly label: string;
  /** Does the customer still need to do something after the order is created? */
  readonly requiresCustomerAction: boolean;
  isAvailable(settings: PaymentSettings): boolean;
  prepareInstructions(
    ctx: { orderNumber: string; amountPaise: number },
    settings: PaymentSettings,
  ): Promise<PaymentInstructions>;
}

export const ManualUpiProvider: PaymentProvider = {
  method: "upi",
  label: "UPI payment",
  requiresCustomerAction: true,
  isAvailable: (s) => s.upiEnabled && Boolean(s.upiId && s.businessName),
  async prepareInstructions(ctx, s) {
    if (!s.upiId || !s.businessName) throw new Error("UPI is not configured");
    const uri = buildUpiUri({
      upiId: s.upiId,
      businessName: s.businessName,
      amountPaise: ctx.amountPaise,
      orderNumber: ctx.orderNumber,
    });
    return {
      kind: "upi",
      upiId: s.upiId,
      businessName: s.businessName,
      uri,
      qrDataUrl: await renderQrDataUrl(uri),
      ownerQrUrl: s.qrImageUrl,
      instructions: s.instructions,
    };
  },
};

export const CodProvider: PaymentProvider = {
  method: "cod",
  label: "Cash on delivery",
  requiresCustomerAction: false,
  isAvailable: (s) => s.codEnabled,
  async prepareInstructions() {
    return { kind: "cod", note: "Please keep the exact amount ready. You pay when your order is delivered." };
  },
};

const PROVIDERS: Record<PaymentMethod, PaymentProvider> = {
  upi: ManualUpiProvider,
  cod: CodProvider,
};

export function getProvider(method: PaymentMethod): PaymentProvider {
  return PROVIDERS[method];
}
