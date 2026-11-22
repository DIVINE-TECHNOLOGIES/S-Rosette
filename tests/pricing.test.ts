import { describe, expect, it } from "vitest";
import {
  mergeLines,
  priceCart,
  shippingFor,
  type CatalogVariant,
  type PricingRules,
} from "@/lib/pricing";

const rules: PricingRules = {
  shippingFlatFee: 5000,
  shippingFreeThreshold: 100000,
  codEnabled: true,
  codFee: 2000,
  codMaxOrderValue: 300000,
};

const v = (over: Partial<CatalogVariant> = {}): CatalogVariant => ({
  variantId: "v1",
  productId: "p1",
  productName: "Case",
  productPublished: true,
  variantName: "iPhone 15",
  sku: "SKU1",
  unitPrice: 49900,
  stock: 5,
  isActive: true,
  ...over,
});

const catalog = (...vs: CatalogVariant[]) =>
  new Map(vs.map((x) => [x.variantId, x]));

describe("mergeLines", () => {
  it("sums duplicate variants", () => {
    expect(
      mergeLines([
        { variantId: "a", quantity: 1 },
        { variantId: "a", quantity: 2 },
        { variantId: "b", quantity: 1 },
      ]),
    ).toEqual([
      { variantId: "a", quantity: 3 },
      { variantId: "b", quantity: 1 },
    ]);
  });
});

describe("priceCart", () => {
  it("prices from catalogue data in integer paise", () => {
    const r = priceCart([{ variantId: "v1", quantity: 2 }], catalog(v()), "razorpay", rules);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.subtotal).toBe(99800);
      expect(r.shipping).toBe(5000);
      expect(r.total).toBe(104800);
      expect(Number.isInteger(r.total)).toBe(true);
    }
  });

  it("applies free shipping at the threshold", () => {
    expect(shippingFor(100000, rules)).toBe(0);
    expect(shippingFor(99999, rules)).toBe(5000);
  });

  it("adds a COD fee only for COD", () => {
    const cod = priceCart([{ variantId: "v1", quantity: 1 }], catalog(v()), "cod", rules);
    const online = priceCart([{ variantId: "v1", quantity: 1 }], catalog(v()), "razorpay", rules);
    expect(cod.ok && cod.codFee).toBe(2000);
    expect(online.ok && online.codFee).toBe(0);
  });

  it("rejects unknown variants", () => {
    const r = priceCart([{ variantId: "nope", quantity: 1 }], catalog(v()), "razorpay", rules);
    expect(r).toEqual({ ok: false, problems: [{ variantId: "nope", reason: "not_found" }] });
  });

  it("rejects unpublished products and inactive variants", () => {
    const a = priceCart([{ variantId: "v1", quantity: 1 }], catalog(v({ productPublished: false })), "cod", rules);
    const b = priceCart([{ variantId: "v1", quantity: 1 }], catalog(v({ isActive: false })), "cod", rules);
    expect(a.ok).toBe(false);
    expect(b.ok).toBe(false);
  });

  it("rejects insufficient stock and reports availability", () => {
    const r = priceCart([{ variantId: "v1", quantity: 6 }], catalog(v({ stock: 5 })), "razorpay", rules);
    expect(r).toEqual({
      ok: false,
      problems: [{ variantId: "v1", reason: "insufficient_stock", available: 5 }],
    });
  });

  it("cannot bypass stock by splitting a variant across lines", () => {
    const r = priceCart(
      [
        { variantId: "v1", quantity: 3 },
        { variantId: "v1", quantity: 3 },
      ],
      catalog(v({ stock: 5 })),
      "razorpay",
      rules,
    );
    expect(r.ok).toBe(false);
  });

  it("ignores any price the client might send (only IDs/quantities are accepted)", () => {
    const tampered = [{ variantId: "v1", quantity: 1, unitPrice: 1 }] as never;
    const r = priceCart(tampered, catalog(v()), "razorpay", rules);
    expect(r.ok && r.subtotal).toBe(49900);
  });

  it("enforces COD availability and order-value limit", () => {
    const off = priceCart([{ variantId: "v1", quantity: 1 }], catalog(v()), "cod", { ...rules, codEnabled: false });
    expect(off).toEqual({ ok: false, problems: [], error: "cod_unavailable" });
    const big = priceCart([{ variantId: "v1", quantity: 9 }], catalog(v({ stock: 9 })), "cod", rules);
    expect(big).toEqual({ ok: false, problems: [], error: "cod_limit_exceeded" });
  });
});
