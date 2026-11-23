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

type RazorpayHandlerResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type CreateOrderResponse =
  | {
      ok: true;
      orderNumber: string;
      token: string;
      paid?: boolean;
      razorpay?: { keyId: string; orderId: string; amount: number; currency: string };
      mockPayment?: boolean;
    }
  | {
      ok: false;
      code: string;
      message: string;
      problems?: { variantId: string; reason: string; available?: number }[];
    };

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (r: unknown) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

const EMPTY = {
  name: "",
  phone: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  pinCode: "",
};

export function CheckoutForm() {
  const router = useRouter();
  const { items, ready, subtotal, clear } = useCart();
  const [form, setForm] = useState(EMPTY);
  const [method, setMethod] = useState<PaymentMethod>("razorpay");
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
    if (!keyRef.current || keyRef.current.sig !== sig) {
      keyRef.current = { sig, key: crypto.randomUUID() };
    }
    return keyRef.current.key;
  }

  const shipping = shippingFor(subtotal, {
    shippingFlatFee: siteConfig.shipping.flatFee,
    shippingFreeThreshold: siteConfig.shipping.freeThreshold,
    codEnabled: siteConfig.cod.enabled,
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
      const res = await fetch("/api/checkout/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data: CreateOrderResponse = await res.json();

      if (!data.ok) {
        setFormError(describeProblem(data));
        return;
      }

      const successUrl = `/order/success?o=${encodeURIComponent(data.orderNumber)}&t=${encodeURIComponent(data.token)}`;

      if (method === "cod") {
        clear();
        router.push(successUrl);
        return;
      }

      if (data.paid) {
        clear();
        router.push(successUrl);
        return;
      }

      if (data.mockPayment) {
        // Development-only adapter. NOT a real payment.
        const r = await fetch("/api/payments/mock-confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderNumber: data.orderNumber, token: data.token }),
        });
        if (!r.ok) {
          setFormError("Mock payment failed.");
          return;
        }
        clear();
        router.push(successUrl);
        return;
      }

      if (!data.razorpay) {
        setFormError("Online payment is not available right now.");
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setFormError("Could not load the payment window. Check your connection and try again.");
        return;
      }

      const rzp = new window.Razorpay({
        key: data.razorpay.keyId,
        amount: data.razorpay.amount,
        currency: data.razorpay.currency,
        order_id: data.razorpay.orderId,
        name: siteConfig.name,
        prefill: { name: parsed.data.name, contact: parsed.data.phone, email: parsed.data.email },
        handler: async (resp: RazorpayHandlerResponse) => {
          // The browser callback proves nothing by itself: the server verifies
          // the signature and payment status before the order counts as paid.
          const v = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(resp),
          });
          clear();
          router.push(v.ok ? successUrl : `/order/failed?o=${encodeURIComponent(data.orderNumber)}&t=${encodeURIComponent(data.token)}`);
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.on("payment.failed", () => {
        router.push(`/order/failed?o=${encodeURIComponent(data.orderNumber)}&t=${encodeURIComponent(data.token)}`);
      });
      rzp.open();
      return; // keep busy until the modal resolves
    } catch {
      setFormError("Something went wrong. Please try again.");
    }
    setBusy(false);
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
      <span className="mb-1 block text-sm">
        {label}
        {opts.required === false ? " (optional)" : ""}
      </span>
      <input
        className="field"
        type={opts.type ?? "text"}
        value={form[name]}
        autoComplete={opts.autoComplete}
        inputMode={opts.inputMode}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-err` : undefined}
        onChange={(e) => set(name, e.target.value)}
      />
      {errors[name] && (
        <span id={`${name}-err`} role="alert" className="mt-1 block text-sm text-danger">
          {errors[name]}
        </span>
      )}
    </label>
  );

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

        <fieldset className="mt-6">
          <legend className="mb-2 text-sm">Payment method</legend>
          <label className="mb-2 flex items-start gap-2">
            <input type="radio" name="pm" checked={method === "razorpay"} onChange={() => setMethod("razorpay")} />
            <span>Pay online<span className="block text-xs">Secure payment through Razorpay.</span></span>
          </label>
          {siteConfig.cod.enabled && (
            <label className="flex items-start gap-2">
              <input type="radio" name="pm" checked={method === "cod"} onChange={() => setMethod("cod")} />
              <span>Cash on delivery{codFee > 0 && ` (+${formatPaise(codFee)})`}</span>
            </label>
          )}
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

          <button type="submit" className="btn mt-5 w-full" disabled={busy}>
            {busy ? "Please wait…" : method === "cod" ? "Place order" : "Pay now"}
          </button>
        </div>
      </aside>
    </form>
  );
}

function describeProblem(d: Extract<CreateOrderResponse, { ok: false }>): string {
  if (d.problems?.length) {
    return "Some items are no longer available in the quantity you chose. Please review your cart.";
  }
  return d.message || "We couldn't place your order. Please try again.";
}
