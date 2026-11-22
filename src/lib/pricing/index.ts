/**
 * Server-side order pricing. Pure functions — no I/O — so the rules that decide
 * what a customer is charged are unit-tested. All amounts are integer paise.
 *
 * The browser only ever supplies variant IDs and quantities. Every price,
 * availability and rule below comes from trusted database rows.
 */
import type { PaymentMethod } from "@/types";

export type CatalogVariant = {
  variantId: string;
  productId: string;
  productName: string;
  productPublished: boolean;
  variantName: string;
  sku: string | null;
  /** Effective unit price in paise (variant override or product price). */
  unitPrice: number;
  stock: number;
  isActive: boolean;
};

export type PricingRules = {
  shippingFlatFee: number;
  shippingFreeThreshold: number | null;
  codEnabled: boolean;
  codFee: number;
  codMaxOrderValue: number | null;
};

export type RequestedLine = { variantId: string; quantity: number };

export type PricedLine = {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

export type LineProblem = {
  variantId: string;
  reason: "not_found" | "unavailable" | "insufficient_stock";
  available?: number;
};

export type PricingResult =
  | {
      ok: true;
      lines: PricedLine[];
      subtotal: number;
      shipping: number;
      /** Extra COD handling fee, folded into shipping_amount on the order. */
      codFee: number;
      discount: number;
      total: number;
    }
  | { ok: false; problems: LineProblem[]; error?: string };

/** Collapse repeated variant IDs so the same variant can't dodge stock checks. */
export function mergeLines(lines: RequestedLine[]): RequestedLine[] {
  const map = new Map<string, number>();
  for (const l of lines) {
    map.set(l.variantId, (map.get(l.variantId) ?? 0) + l.quantity);
  }
  return [...map].map(([variantId, quantity]) => ({ variantId, quantity }));
}

export function shippingFor(subtotal: number, rules: PricingRules): number {
  if (
    rules.shippingFreeThreshold != null &&
    subtotal >= rules.shippingFreeThreshold
  ) {
    return 0;
  }
  return rules.shippingFlatFee;
}

export function priceCart(
  requested: RequestedLine[],
  catalog: Map<string, CatalogVariant>,
  method: PaymentMethod,
  rules: PricingRules,
): PricingResult {
  const merged = mergeLines(requested);
  const problems: LineProblem[] = [];
  const lines: PricedLine[] = [];

  for (const r of merged) {
    const v = catalog.get(r.variantId);
    if (!v) {
      problems.push({ variantId: r.variantId, reason: "not_found" });
      continue;
    }
    if (!v.isActive || !v.productPublished) {
      problems.push({ variantId: r.variantId, reason: "unavailable" });
      continue;
    }
    if (v.stock < r.quantity) {
      problems.push({
        variantId: r.variantId,
        reason: "insufficient_stock",
        available: Math.max(0, v.stock),
      });
      continue;
    }
    if (!Number.isInteger(v.unitPrice) || v.unitPrice <= 0) {
      problems.push({ variantId: r.variantId, reason: "unavailable" });
      continue;
    }
    lines.push({
      variantId: v.variantId,
      productId: v.productId,
      productName: v.productName,
      variantName: v.variantName,
      sku: v.sku,
      unitPrice: v.unitPrice,
      quantity: r.quantity,
      lineTotal: v.unitPrice * r.quantity,
    });
  }

  if (problems.length > 0) return { ok: false, problems };

  const subtotal = lines.reduce((n, l) => n + l.lineTotal, 0);
  const shipping = shippingFor(subtotal, rules);
  const discount = 0; // No discount system in MVP scope.

  let codFee = 0;
  if (method === "cod") {
    if (!rules.codEnabled) {
      return { ok: false, problems: [], error: "cod_unavailable" };
    }
    if (
      rules.codMaxOrderValue != null &&
      subtotal + shipping > rules.codMaxOrderValue
    ) {
      return { ok: false, problems: [], error: "cod_limit_exceeded" };
    }
    codFee = rules.codFee;
  }

  return {
    ok: true,
    lines,
    subtotal,
    shipping,
    codFee,
    discount,
    total: subtotal + shipping + codFee - discount,
  };
}
