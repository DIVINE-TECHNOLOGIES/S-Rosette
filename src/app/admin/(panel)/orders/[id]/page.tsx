import { notFound } from "next/navigation";
import { Flash } from "@/components/admin/Flash";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";
import { ORDER_STATUSES } from "@/types";
import { clearReviewAction, recordCodAction, setOrderNoteAction, setOrderStatusAction } from "../../../actions";

type OrderItem = { id: string; product_name_snapshot: string; variant_name_snapshot: string; sku_snapshot: string | null; quantity: number; line_total: number };

const REVIEW_TEXT: Record<string, string> = {
  amount_mismatch: "Paid amount didn't match the order total. Check Razorpay before fulfilling.",
  duplicate_payment: "The customer paid twice. Refund the extra payment in the Razorpay Dashboard.",
  paid_on_cancelled_order: "Payment arrived for a cancelled order (stock was gone or you cancelled it). Refund in the Razorpay Dashboard.",
  partial_refund: "A partial refund was processed in Razorpay.",
};

export default async function OrderDetail({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [{ supabase }, { id }, sp] = await Promise.all([requireAdmin(), params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data: o }, { data: audit }] = await Promise.all([
    supabase.from("orders").select("*, order_items(*)").eq("id", id).maybeSingle(),
    supabase.from("order_audit").select("action, details, created_at").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  if (!o) notFound();
  const cancelled = o.order_status === "cancelled";

  return (
    <>
      <h1 className="text-4xl">{o.order_number}</h1>
      <p className="text-sm">{new Date(o.created_at).toLocaleString("en-IN")}</p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      {o.needs_review && (
        <div role="alert" className="mb-6 border border-danger p-4 text-sm text-danger">
          <p className="font-medium">Needs review</p>
          <p>{REVIEW_TEXT[o.review_reason ?? ""] ?? o.review_reason}</p>
          <form action={clearReviewAction} className="mt-2"><input type="hidden" name="orderId" value={o.id} /><button className="underline" type="submit">Mark as reviewed</button></form>
        </div>
      )}

      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="mb-2 text-2xl">Customer &amp; delivery</h2>
          <p>{o.ship_name}<br />{o.ship_phone}{o.ship_email ? <><br />{o.ship_email}</> : null}</p>
          <p className="mt-2 text-sm">{o.ship_address_line1}{o.ship_address_line2 ? `, ${o.ship_address_line2}` : ""}{o.ship_landmark ? ` (${o.ship_landmark})` : ""}<br />{o.ship_city}, {o.ship_state} {o.ship_pin_code}</p>
        </section>
        <section>
          <h2 className="mb-2 text-2xl">Payment</h2>
          <p className="text-sm">Method: <strong>{o.payment_method === "cod" ? "Cash on delivery" : "Razorpay (online)"}</strong><br />
            Payment status: <strong>{o.payment_status}</strong><br />Order status: <strong>{o.order_status}</strong></p>
          {o.razorpay_order_id && <p className="mt-2 break-all text-xs">Razorpay order: {o.razorpay_order_id}<br />Razorpay payment: {o.razorpay_payment_id ?? "—"}</p>}
          {o.payment_method === "cod" && o.payment_status === "pending" && !cancelled && (
            <form action={recordCodAction} className="mt-3"><input type="hidden" name="orderId" value={o.id} /><button className="btn btn-outline" type="submit">Record COD cash collected</button></form>
          )}
          {o.cod_collected_at && <p className="mt-2 text-xs">COD collected {new Date(o.cod_collected_at).toLocaleString("en-IN")}</p>}
          {o.payment_method === "razorpay" && <p className="mt-2 text-xs">Online payments can only be marked paid by verified Razorpay confirmation. Refunds are issued in the Razorpay Dashboard; this page updates when Razorpay confirms.</p>}
        </section>
      </div>

      <section className="mt-8"><h2 className="mb-2 text-2xl">Items</h2>
        <ul className="divide-y divide-line border-y border-line text-sm">
          {(o.order_items as OrderItem[]).map((i) => <li key={i.id} className="flex justify-between py-2"><span>{i.product_name_snapshot} · {i.variant_name_snapshot}{i.sku_snapshot ? ` (${i.sku_snapshot})` : ""} × {i.quantity}</span><span>{formatPaise(i.line_total)}</span></li>)}
        </ul>
        <p className="mt-2 text-right text-sm">Subtotal {formatPaise(o.subtotal_amount)} · Shipping {formatPaise(o.shipping_amount)}{o.cod_fee_amount > 0 ? ` · COD fee ${formatPaise(o.cod_fee_amount)}` : ""}<br /><strong>Total {formatPaise(o.total_amount)}</strong></p>
      </section>

      <section className="mt-8 grid gap-8 md:grid-cols-2">
        <div><h2 className="mb-2 text-2xl">Fulfilment status</h2>
          {cancelled ? <p className="text-sm">Cancelled{o.cancel_reason ? ` (${o.cancel_reason.replace(/_/g, " ")})` : ""}.</p> : (
            <form action={setOrderStatusAction} className="flex gap-2">
              <input type="hidden" name="orderId" value={o.id} />
              <select name="status" defaultValue={o.order_status} aria-label="Order status" className="field">{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              <button className="btn" type="submit">Update</button>
            </form>
          )}
          <p className="mt-2 text-xs">Cancelling returns reserved stock automatically.</p>
        </div>
        <div><h2 className="mb-2 text-2xl">Internal note</h2>
          <form action={setOrderNoteAction} className="space-y-2"><input type="hidden" name="orderId" value={o.id} />
            <textarea name="note" rows={3} defaultValue={o.admin_note ?? ""} aria-label="Internal note" className="field" /><button className="btn btn-outline" type="submit">Save note</button></form>
        </div>
      </section>

      <section className="mt-8"><h2 className="mb-2 text-2xl">History</h2>
        <ul className="space-y-1 text-xs">{(audit ?? []).map((a, i) => <li key={i}>{new Date(a.created_at).toLocaleString("en-IN")} — {a.action.replace(/_/g, " ")}</li>)}</ul>
      </section>
    </>
  );
}
