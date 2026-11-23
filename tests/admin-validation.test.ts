import { describe, expect, it } from "vitest";
import { productSchema, rupeesToPaise, variantSchema } from "@/lib/validation/admin";

describe("rupeesToPaise", () => {
  it.each([["499", 49900], ["499.5", 49950], ["0.99", 99], ["1299.00", 129900]])("%s → %d paise", (i, o) => {
    expect(rupeesToPaise.parse(i)).toBe(o);
  });
  it.each(["", "-5", "abc", "1.234", "1e3", "₹499"])("rejects %j", (i) => {
    expect(rupeesToPaise.safeParse(i).success).toBe(false);
  });
  it("is exact in integer paise (no float drift)", () => {
    expect(rupeesToPaise.parse("19.99")).toBe(1999);
    expect(rupeesToPaise.parse("1.15")).toBe(115);
  });
});

describe("productSchema", () => {
  const ok = { name: "A", slug: "a-b", price: "499", isFeatured: false, isPublished: false };
  it("accepts valid input", () => expect(productSchema.safeParse(ok).success).toBe(true));
  it("rejects zero price, empty name and bad slugs", () => {
    expect(productSchema.safeParse({ ...ok, price: "0" }).success).toBe(false);
    expect(productSchema.safeParse({ ...ok, name: " " }).success).toBe(false);
    for (const slug of ["Bad Slug", "a--b", "-a", "a_b", ""]) {
      expect(productSchema.safeParse({ ...ok, slug }).success).toBe(false);
    }
  });
});

describe("variantSchema", () => {
  const ok = { productId: "a0000000-0000-4000-8000-000000000001", phoneModel: "iPhone 15", stockQuantity: "3" };
  it("coerces stock and rejects negatives / fractions", () => {
    expect(variantSchema.parse(ok).stockQuantity).toBe(3);
    expect(variantSchema.safeParse({ ...ok, stockQuantity: "-1" }).success).toBe(false);
    expect(variantSchema.safeParse({ ...ok, stockQuantity: "1.5" }).success).toBe(false);
  });
});
