import "server-only";
import type { PaymentSettings } from "@/lib/payments/provider";
import { createServiceClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, storagePublicUrl } from "@/lib/supabase/config";

/** Safe defaults when the database isn't connected yet: UPI off, COD on. */
const DEFAULTS: PaymentSettings = {
  upiEnabled: false, codEnabled: true, upiId: null, businessName: null, qrImageUrl: null, instructions: null,
};

/**
 * Read via the service role: the table is not readable by the public. The values
 * reach customers only through the server (with the order token) or the checkout
 * page's enabled flags.
 */
export async function getPaymentSettings(): Promise<PaymentSettings> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return DEFAULTS;
  const { data, error } = await createServiceClient().from("payment_settings").select("*").maybeSingle();
  if (error || !data) return DEFAULTS;
  return {
    upiEnabled: data.upi_enabled,
    codEnabled: data.cod_enabled,
    upiId: data.upi_id,
    businessName: data.business_name,
    qrImageUrl: data.qr_image_path ? storagePublicUrl(data.qr_image_path) : null,
    instructions: data.instructions,
  };
}
