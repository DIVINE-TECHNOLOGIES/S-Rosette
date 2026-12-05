import { describe, expect, it } from "vitest";
import { buildUpiUri, isValidUpiId, paiseToUpiAmount } from "@/lib/payments/upi";
import { sniffImage } from "@/lib/payments/image";
import { upiReferenceSchema } from "@/lib/validation/checkout";

describe("paiseToUpiAmount", () => {
  it.each([[49900, "499.00"], [49950, "499.50"], [5, "0.05"], [0, "0.00"], [129999, "1299.99"]])("%d paise → %s", (p, o) => {
    expect(paiseToUpiAmount(p)).toBe(o);
  });
  it("rejects non-integers and negatives", () => {
    expect(() => paiseToUpiAmount(10.5)).toThrow();
    expect(() => paiseToUpiAmount(-1)).toThrow();
  });
});

describe("isValidUpiId", () => {
  it.each(["shop@okhdfcbank", "s.rosette-1@ybl", "9876543210@paytm", "a_b@upi"])("accepts %s", (v) => expect(isValidUpiId(v)).toBe(true));
  it.each(["nohandle", "a@b", "has space@okbank", "x@@bank", "@bank", "a@1bank", "shop@bank?x=1"])("rejects %s", (v) => expect(isValidUpiId(v)).toBe(false));
});

describe("buildUpiUri", () => {
  const base = { upiId: "shop@okbank", businessName: "S.Rosette", amountPaise: 99950, orderNumber: "ORD-001001" };
  it("builds the spec'd URI with exact amount, INR and order id", () => {
    const u = new URL(buildUpiUri(base));
    expect(u.protocol).toBe("upi:");
    expect(u.searchParams.get("pa")).toBe("shop@okbank");
    expect(u.searchParams.get("pn")).toBe("S.Rosette");
    expect(u.searchParams.get("am")).toBe("999.50");
    expect(u.searchParams.get("cu")).toBe("INR");
    expect(u.searchParams.get("tn")).toBe("ORD-001001");
  });
  it("encodes spaces as %20 and neutralises injected parameters in the name", () => {
    const uri = buildUpiUri({ ...base, businessName: "Rose & Co&am=1" });
    expect(uri).toContain("pn=Rose%20%26%20Co%26am%3D1");
    expect(uri).not.toContain("+");
    expect(new URL(uri).searchParams.get("am")).toBe("999.50"); // not overridable
  });
  it("refuses an invalid UPI ID", () => {
    expect(() => buildUpiUri({ ...base, upiId: "bad id" })).toThrow();
  });
});

describe("upiReferenceSchema", () => {
  it("trims and uppercases", () => expect(upiReferenceSchema.parse("  ab12cd34ef56 ")).toBe("AB12CD34EF56"));
  it.each(["", "1234567", "12 3456 7890", "abc-def-ghij", "x".repeat(31), "1234567890'--"])("rejects %j", (v) => {
    expect(upiReferenceSchema.safeParse(v).success).toBe(false);
  });
});

describe("sniffImage (content, not claimed type)", () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const webp = Uint8Array.from([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]);
  it("recognises PNG, JPEG, WebP", () => {
    expect(sniffImage(png)?.mime).toBe("image/png");
    expect(sniffImage(jpg)?.ext).toBe("jpg");
    expect(sniffImage(webp)?.mime).toBe("image/webp");
  });
  it("rejects HTML/SVG/scripts and empty input even if named .png", () => {
    expect(sniffImage(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(Buffer.from("<html><script>"))).toBeNull();
    expect(sniffImage(Buffer.from("GIF89a...."))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});
