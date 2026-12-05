"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { formatPaise } from "@/lib/money";
import { shippingFor } from "@/lib/pricing";
import { siteConfig } from "@/lib/site";
import { checkoutSchema } from "@/lib/validation/checkout";
import type { PaymentMethod } from "@/types";

type CreateOrderResponse =
  | { ok: true; orderNumber: string; token: string }
  | { ok: false; code: string; message: string; problems?: unknown[] };

const EMPTY = {
  name: "", phone: "", email: "", addressLine1: "", addressLine2: "",
  landmark: "", city: "", state: "", pinCode: "",
};

function UpiIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM19 14h2M14 19h2M19 19h2v2" />
    </svg>
  );
}
function CodIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9v.01M18 15v.01" />
    </svg>
  );
}

export function CheckoutForm({ upiEnabled, codEnabled }: { upiEnabled: boolean; codEnabled: boolean }) {
  const router = useRouter();
  const { items, ready, subtotal, clear } = useCart();
  const [form, setForm] = useState(EMPTY);
  const [method, setMethod] = useState<PaymentMethod>(upiEnabled ? "upi" : "cod");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // One idempotency key per distinct cart + method, so retries never double-order.
  const keyRef = useRef<{ sig: string; key: string } | null>(null);
  const sig = useMemo(
    () => JSON.stringify([method, items.map((i) => [i.variantId, i.quantity])]),
    [method, items],
  );
  function checkoutKey() {
    if (!keyRef.current || keyRef.current.sig !== sig) keyRef.current = { sig, key: crypto.randomUUID() };
    return keyRef.current.key;
  }

  const shipping = shippingFor(subtotal, {
    shippingFlatFee: siteConfig.shipping.flatFee,
    shippingFreeThreshold: siteConfig.shipping.freeThreshold,
    codEnabled,
    codFee: siteConfig.cod.fee,
    codMaxOrderValue: siteConfig.cod.maxOrderValue,
  });
  const codFee = method === "cod" ? siteConfig.cod.fee : 0;

  function set(name: keyof typeof EMPTY, value: string) {
    setForm((f) => ({ ...f, [name]: value }));
    setErrors((e) => ({ ...e, [name]: "" }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setFormError(null);

    const parsed = checkoutSchema.safeParse({
      ...form,
      email: form.email || undefined,
      addressLine2: form.addressLine2 || undefined,
      landmark: form.landmark || undefined,
      paymentMethod: method,
      items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      checkoutKey: checkoutKey(),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0]);
        if (!next[k]) next[k] = issue.message;
      }
      setErrors(next);
      if (next.items) setFormError(next.items);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data: CreateOrderResponse = await res.json();
      if (!data.ok) {
        setFormError(
          data.problems?.length
            ? "Some items are no longer available in the quantity you chose. Please review your cart."
            : data.message || "We couldn't place your order. Please try again.",
        );
        setBusy(false);
        return;
      }
      clear();
      // UPI: the confirmation page shows the QR code and the reference form.
      router.push(`/order/success?o=${encodeURIComponent(data.orderNumber)}&t=${encodeURIComponent(data.token)}`);
    } catch {
      setFormError("Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  if (!ready) return <div className="mx-auto max-w-5xl px-4 py-16" aria-busy="true">Loading…</div>;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-4xl">Your cart is empty</h1>
        <Link href="/shop" className="btn mt-6">Continue shopping</Link>
      </div>
    );
  }

  const field = (name: keyof typeof EMPTY, label: string, opts: { required?: boolean; type?: string; autoComplete?: string; inputMode?: "numeric" | "tel" | "email" } = {}) => (
    <label className="block">
      <span className="mb-1 block text-sm">{label}{opts.required === false ? " (optional)" : ""}</span>
      <input
        className="field" type={opts.type ?? "text"} value={form[name]}
        autoComplete={opts.autoComplete} inputMode={opts.inputMode}
        aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-err` : undefined}
        onChange={(e) => set(name, e.target.value)}
      />
      {errors[name] && <span id={`${name}-err`} role="alert" className="mt-1 block text-sm text-danger">{errors[name]}</span>}
    </label>
  );

  const card = (m: PaymentMethod, title: string, desc: string, icon: React.ReactNode) => (
    <label className={`flex cursor-pointer items-start gap-3 border p-4 ${method === m ? "border-cocoa bg-cream" : "border-line"}`}>
      <input type="radio" name="pm" className="mt-1" checked={method === m} onChange={() => setMethod(m)} />
      <span className="text-cocoa">{icon}</span>
      <span><span className="block font-medium">{title}</span><span className="block text-sm">{desc}</span></span>
    </label>
  );

  const noMethods = !upiEnabled && !codEnabled;

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-5xl gap-10 px-4 py-10 md:grid-cols-5">
      <div className="space-y-4 md:col-span-3">
        <h1 className="text-4xl">Checkout</h1>
        {field("name", "Full name", { autoComplete: "name" })}
        {field("phone", "Mobile number", { type: "tel", inputMode: "tel", autoComplete: "tel" })}
        {field("email", "Email", { required: false, type: "email", inputMode: "email", autoComplete: "email" })}
        {field("addressLine1", "Address line 1", { autoComplete: "address-line1" })}
        {field("addressLine2", "Address line 2", { required: false, autoComplete: "address-line2" })}
        {field("landmark", "Landmark", { required: false })}
        <div className="grid gap-4 sm:grid-cols-3">
          {field("city", "City", { autoComplete: "address-level2" })}
          {field("state", "State", { autoComplete: "address-level1" })}
          {field("pinCode", "PIN code", { inputMode: "numeric", autoComplete: "postal-code" })}
        </div>

        <fieldset className="mt-6 space-y-3">
          <legend className="mb-2 text-sm">Payment method</legend>
          {noMethods && <p role="alert" className="text-sm text-danger">No payment method is available right now. Please contact us.</p>}
          {upiEnabled && card("upi", "UPI payment", "Pay with Google Pay, PhonePe, Paytm or any UPI app. You'll scan a QR code after placing the order, then enter your UTR reference. We confirm it manually.", <UpiIcon />)}
          {codEnabled && card("cod", "Cash on delivery", `Pay in cash when your order arrives.${siteConfig.cod.fee > 0 ? ` A ${formatPaise(siteConfig.cod.fee)} COD fee applies.` : ""}`, <CodIcon />)}
        </fieldset>
      </div>

      <aside className="md:col-span-2">
        <div className="border border-line bg-cream p-5">
          <h2 className="text-2xl">Order summary</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {items.map((i) => (
              <li key={i.variantId} className="flex justify-between gap-3">
                <span>{i.name} · {i.phoneModel} × {i.quantity}</span>
                <span>{formatPaise(i.unitPrice * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPaise(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Shipping</dt><dd>{shipping === 0 ? "Free" : formatPaise(shipping)}</dd></div>
            {codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatPaise(codFee)}</dd></div>}
            <div className="flex justify-between pt-2 text-base font-medium"><dt>Total</dt><dd>{formatPaise(subtotal + shipping + codFee)}</dd></div>
          </dl>
          <p className="mt-3 text-xs">Final amounts are confirmed by our server when you place the order.</p>

          {formError && <p role="alert" className="mt-4 text-sm text-danger">{formError}</p>}

          <button type="submit" className="btn mt-5 w-full" disabled={busy || noMethods}>
            {busy ? "Please wait…" : method === "cod" ? "Place order" : "Place order & pay by UPI"}
          </button>
        </div>
      </aside>
    </form>
  );
}
