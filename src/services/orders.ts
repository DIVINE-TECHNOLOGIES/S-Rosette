import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { CatalogVariant } from "@/lib/pricing";

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Load authoritative variant data for pricing. Service role: server only. */
export async function loadCatalogVariants(
  variantIds: string[],
): Promise<Map<string, CatalogVariant>> {
  const { data, error } = await createServiceClient()
    .from("product_variants")
    .select(
      "id, product_id, phone_model, colour, sku, stock_quantity, price_override, is_active, products(name, price, is_published, is_archived)",
    )
    .in("id", variantIds);
  if (error) throw new Error(`catalog lookup failed: ${error.message}`);

  const map = new Map<string, CatalogVariant>();
  for (const r of (data ?? []) as any[]) {
    const p = Array.isArray(r.products) ? r.products[0] : r.products;
    if (!p) continue;
    map.set(r.id, {
      variantId: r.id,
      productId: r.product_id,
      productName: p.name,
      productPublished: p.is_published && !p.is_archived,
      variantName: r.phone_model + (r.colour ? ` / ${r.colour}` : ""),
      sku: r.sku,
      unitPrice: r.price_override ?? p.price,
      stock: r.stock_quantity,
      isActive: r.is_active,
    });
  }
  return map;
}

export type PublicOrder = {
  orderNumber: string;
  createdAt: string;
  paymentMethod: "razorpay" | "cod";
  paymentStatus: string;
  orderStatus: string;
  subtotal: number;
  shipping: number;
  codFee: number;
  total: number;
  shipName: string;
  shipSummary: string;
  items: { name: string; variant: string; quantity: number; lineTotal: number }[];
};

/**
 * Guest-safe order lookup: requires BOTH the order number and the unguessable
 * token issued at checkout. Returns nothing otherwise.
 */
export async function getOrderForConfirmation(
  orderNumber: string,
  token: string,
): Promise<PublicOrder | null> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  if (!/^ORD-\d{6,}$/.test(orderNumber) || !/^[a-f0-9]{64}$/.test(token)) return null;

  const { data } = await createServiceClient()
    .from("orders")
    .select("*, order_items(*)")
    .eq("order_number", orderNumber)
    .eq("public_token", token)
    .maybeSingle();
  if (!data) return null;
  const o = data as any;
  return {
    orderNumber: o.order_number,
    createdAt: o.created_at,
    paymentMethod: o.payment_method,
    paymentStatus: o.payment_status,
    orderStatus: o.order_status,
    subtotal: o.subtotal_amount,
    shipping: o.shipping_amount,
    codFee: o.cod_fee_amount,
    total: o.total_amount,
    shipName: o.ship_name,
    shipSummary: [o.ship_address_line1, o.ship_address_line2, o.ship_city, `${o.ship_state} ${o.ship_pin_code}`]
      .filter(Boolean)
      .join(", "),
    items: (o.order_items ?? []).map((i: any) => ({
      name: i.product_name_snapshot,
      variant: i.variant_name_snapshot,
      quantity: i.quantity,
      lineTotal: i.line_total,
    })),
  };
}
