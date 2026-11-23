import type { Metadata } from "next";
import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { siteConfig } from "@/lib/site";
import { getOrderForConfirmation } from "@/services/orders";

export const metadata: Metadata = { title: "Order confirmation", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderSuccess({
  searchParams,
}: {
  searchParams: Promise<{ o?: string; t?: string }>;
}) {
  const { o, t } = await searchParams;
  const order = o && t ? await getOrderForConfirmation(o, t) : null;

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-4xl">We couldn&apos;t find that order</h1>
        <p className="mt-3 text-sm">Check the link from your confirmation, or get in touch with us.</p>
        <Link href="/contact" className="btn mt-6">Contact</Link>
      </div>
    );
  }

  const online = order.paymentMethod === "razorpay";
  const paid = order.paymentStatus === "captured";
  // Headline reflects VERIFIED server state only, never the browser redirect.
  const headline = !online ? "Order placed" : paid ? "Payment received" : "We're confirming your payment";
  const paymentLabel = !online
    ? "Cash on delivery — pay when your order arrives"
    : paid
      ? "Paid online (verified)"
      : order.paymentStatus === "failed"
        ? "Payment failed"
        : "Awaiting payment confirmation";

  return (
    <div className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="text-4xl">{headline}</h1>
      <p className="mt-2">Order number <strong>{order.orderNumber}</strong></p>
      <p className="text-sm">{new Date(order.createdAt).toLocaleDateString("en-IN", { dateStyle: "long" })}</p>

      {online && !paid && order.paymentStatus !== "failed" && (
        <p role="status" className="mt-4 border border-line bg-cream p-3 text-sm">
          Your bank hasn&apos;t confirmed the payment yet. This page will show &ldquo;paid&rdquo; once it is
          confirmed — refresh in a minute. Quote your order number if you need help.
        </p>
      )}

      <ul className="mt-8 divide-y divide-line border-y border-line">
        {order.items.map((i, idx) => (
          <li key={idx} className="flex justify-between py-3 text-sm">
            <span>{i.name} · {i.variant} × {i.quantity}</span>
            <span>{formatPaise(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-1 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPaise(order.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Shipping</dt><dd>{order.shipping === 0 ? "Free" : formatPaise(order.shipping)}</dd></div>
        {order.codFee > 0 && <div className="flex justify-between"><dt>COD fee</dt><dd>{formatPaise(order.codFee)}</dd></div>}
        <div className="flex justify-between text-base font-medium"><dt>{online ? "Total" : "Total payable"}</dt><dd>{formatPaise(order.total)}</dd></div>
      </dl>

      <div className="mt-8 space-y-1 text-sm">
        <p><strong>Payment:</strong> {paymentLabel}</p>
        <p><strong>Delivering to:</strong> {order.shipName}, {order.shipSummary}</p>
      </div>

      <p className="mt-8 text-sm">
        We&apos;ll be in touch about your order.{" "}
        {siteConfig.contact.email || siteConfig.contact.phone ? "" : (
          <Link href="/contact" className="underline">Contact us</Link>
        )}
      </p>
      <Link href="/shop" className="btn btn-outline mt-6">Continue shopping</Link>
    </div>
  );
}
