import type { Metadata } from "next";
import Link from "next/link";
import { formatPaise } from "@/lib/money";
import { UpiPaymentPanel } from "@/components/checkout/UpiPaymentPanel";
import { getProvider } from "@/lib/payments/provider";
import { getOrderForConfirmation } from "@/services/orders";
import { getSiteContent } from "@/services/site-content";
import { getPaymentSettings } from "@/services/payment-settings";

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

  const pay = order.payment;
  const isUpi = order.paymentMethod === "upi";
  // Headline reflects VERIFIED server state only. Submitting a UTR is not payment.
  const headline = !isUpi
    ? "Order placed"
    : pay.status === "paid" ? "Payment verified"
    : pay.status === "submitted" ? "Payment submitted for verification"
    : pay.status === "rejected" ? "Payment could not be verified"
    : pay.status === "refunded" ? "Payment refunded"
    : "Order placed — complete your UPI payment";
  const paymentLabel = !isUpi
    ? pay.status === "paid" ? "Cash on delivery — payment collected"
      : pay.status === "refunded" ? "Refunded"
      : "Cash on delivery — pay when your order arrives"
    : pay.status === "paid" ? "Paid via UPI (verified)"
    : pay.status === "submitted" ? `Submitted, awaiting verification${pay.reference ? ` (ref ${pay.reference})` : ""}`
    : pay.status === "rejected" ? "Rejected"
    : pay.status === "refunded" ? "Refunded"
    : "Awaiting your UPI payment";

  const settings = await getPaymentSettings();
  const contact = (await getSiteContent()).contact;
  const needsUpi = isUpi && (pay.status === "pending" || pay.status === "rejected") && order.orderStatus !== "cancelled";
  const instr = needsUpi && getProvider("upi").isAvailable(settings)
    ? await getProvider("upi").prepareInstructions({ orderNumber: order.orderNumber, amountPaise: order.total }, settings)
    : null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="text-4xl">{headline}</h1>
      <p className="mt-2">Order number <strong>{order.orderNumber}</strong></p>
      <p className="text-sm">{new Date(order.createdAt).toLocaleDateString("en-IN", { dateStyle: "long" })}</p>

      {isUpi && pay.status === "submitted" && (
        <p role="status" className="mt-4 border border-line bg-cream p-3 text-sm">
          Payment submitted successfully. Your payment will be verified shortly. We&apos;ll confirm your
          order once we see the credit in our account.
        </p>
      )}
      {isUpi && pay.status === "rejected" && (
        <p role="alert" className="mt-4 border border-line bg-cream p-3 text-sm">
          We couldn&apos;t verify this payment{pay.rejectionReason ? `: ${pay.rejectionReason}` : "."} Please
          check the reference and submit it again below, or contact us.
        </p>
      )}
      {!isUpi && (
        <p className="mt-4 border border-line bg-cream p-3 text-sm">
          Please keep {formatPaise(order.total)} ready. You pay in cash when your order is delivered.
        </p>
      )}
      {order.orderStatus === "cancelled" && (
        <p role="alert" className="mt-4 text-sm text-danger">This order has been cancelled.</p>
      )}

      {instr && instr.kind === "upi" && (
        <UpiPaymentPanel
          orderNumber={order.orderNumber} token={t!} amountPaise={order.total}
          upiId={instr.upiId} businessName={instr.businessName} uri={instr.uri}
          qrDataUrl={instr.qrDataUrl} ownerQrUrl={instr.ownerQrUrl} instructions={instr.instructions}
          resubmit={pay.status === "rejected"}
        />
      )}
      {needsUpi && !instr && (
        <p role="alert" className="mt-4 text-sm text-danger">UPI payment is currently unavailable. Please contact us with your order number.</p>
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
        <div className="flex justify-between text-base font-medium"><dt>{isUpi ? "Total" : "Total payable"}</dt><dd>{formatPaise(order.total)}</dd></div>
      </dl>

      <div className="mt-8 space-y-1 text-sm">
        <p><strong>Payment:</strong> {paymentLabel}</p>
        <p><strong>Delivering to:</strong> {order.shipName}, {order.shipSummary}</p>
      </div>

      <p className="mt-8 text-sm">
        We&apos;ll be in touch about your order.{" "}
        {contact.email || contact.phone ? "" : (
          <Link href="/contact" className="underline">Contact us</Link>
        )}
      </p>
      <Link href="/shop" className="btn btn-outline mt-6">Continue shopping</Link>
    </div>
  );
}
