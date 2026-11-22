import { describe, expect, it } from "vitest";
import { checkoutSchema } from "@/lib/validation/checkout";

const base = {
  name: "Asha Rao",
  phone: "9876543210",
  addressLine1: "12 Rose Lane",
  city: "Delhi",
  state: "Delhi",
  pinCode: "110001",
  paymentMethod: "cod" as const,
  items: [{ variantId: "b0000000-0000-4000-8000-000000000010", quantity: 1 }],
  checkoutKey: "0123456789abcdef0123",
};

describe("checkoutSchema", () => {
  it("accepts a valid order and normalises the phone", () => {
    const r = checkoutSchema.safeParse({ ...base, phone: "+91 98765 43210".replace(/ /g, "") });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.phone).toBe("9876543210");
  });

  it.each(["12345", "0123456", "1234567", "11000a", "1100011"])("rejects bad PIN %s", (pinCode) => {
    expect(checkoutSchema.safeParse({ ...base, pinCode }).success).toBe(false);
  });

  it.each(["12345", "5876543210", "98765432101", "abcdefghij"])("rejects bad phone %s", (phone) => {
    expect(checkoutSchema.safeParse({ ...base, phone }).success).toBe(false);
  });

  it("treats email as optional but validates it when present", () => {
    expect(checkoutSchema.safeParse({ ...base, email: "" }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, email: "a@b.co" }).success).toBe(true);
  });

  it("rejects empty carts, bad quantities and unknown payment methods", () => {
    expect(checkoutSchema.safeParse({ ...base, items: [] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, items: [{ ...base.items[0], quantity: 0 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, items: [{ ...base.items[0], quantity: 1.5 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, paymentMethod: "bitcoin" }).success).toBe(false);
  });

  it("rejects non-UUID variant ids", () => {
    expect(checkoutSchema.safeParse({ ...base, items: [{ variantId: "abc", quantity: 1 }] }).success).toBe(false);
  });
});
