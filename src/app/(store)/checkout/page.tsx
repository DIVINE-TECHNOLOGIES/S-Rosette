import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { getProvider } from "@/lib/payments/provider";
import { getPaymentSettings } from "@/services/payment-settings";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic"; // reflects the owner's settings immediately

export default async function CheckoutPage() {
  const s = await getPaymentSettings();
  return (
    <CheckoutForm
      upiEnabled={getProvider("upi").isAvailable(s)}
      codEnabled={getProvider("cod").isAvailable(s)}
    />
  );
}
