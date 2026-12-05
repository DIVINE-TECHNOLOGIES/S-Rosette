import Link from "next/link";
import { Flash } from "@/components/admin/Flash";
import { PaymentActions } from "@/components/admin/PaymentActions";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";
import { signedScreenshotUrls } from "@/services/payments";

type SP = { status?: string; method?: string; q?: string; ok?: string; error?: string };
const STATUSES = ["pending", "submitted", "paid", "rejected", "refunded"];
const METHODS = ["upi", "cod"];

type Row = {
  id: string; order_id: string; payment_method: "upi" | "cod"; payment_status: string; amount: number;
  transaction_reference: string | null; payment_screenshot_path: string | null; rejection_reason: string | null;
  submitted_at: string | null; created_at: string;
  orders: { order_number: string; ship_name: string; ship_phone: string; order_status: string };
};

export default async function PaymentsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  let q = supabase
    .from("payments")
    .select("*, orders!inner(order_number, ship_name, ship_phone, order_status)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (sp.status && STATUSES.includes(sp.status)) q = q.eq("payment_status", sp.status);
  if (sp.method && METHODS.includes(sp.method)) q = q.eq("payment_method", sp.method);
  // Strip PostgREST filter syntax so search text can't alter the query.
  const term = sp.q?.replace(/[^\p{L}\p{N}.\s-]/gu, "").trim();
  if (term) {
    q = q.or(`order_number.ilike.%${term}%,ship_phone.ilike.%${term}%`, { referencedTable: "orders" });
  }
  const { data } = await q;
  const rows = (data ?? []) as unknown as Row[];
  const urls = await signedScreenshotUrls(rows.map((r) => r.payment_screenshot_path ?? ""));
  const returnTo = "/admin/payments" + (sp.status || sp.method || sp.q
    ? `?${new URLSearchParams(Object.entries({ status: sp.status, method: sp.method, q: sp.q }).filter(([, v]) => v) as [string, string][])}`
    : "");

  return (
    <>
      <h1 className="text-4xl">Payments</h1>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>
      <p className="text-sm">UPI payments are never marked paid automatically. Check the credit in your bank or UPI app, then approve.</p>
      <form method="get" className="mt-4 grid gap-3 border border-line bg-cream p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input name="q" defaultValue={sp.q} placeholder="Order no. or phone" aria-label="Search" className="field" />
        <select name="status" defaultValue={sp.status ?? ""} aria-label="Payment status" className="field"><option value="">Any status</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="method" defaultValue={sp.method ?? ""} aria-label="Method" className="field"><option value="">Any method</option>{METHODS.map((s) => <option key={s} value={s}>{s.toUpperCase()}</option>)}</select>
        <button className="btn" type="submit">Filter</button>
      </form>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-line"><th className="py-2">Order</th><th>Customer</th><th>Method</th><th>Amount</th><th>Reference</th><th>Screenshot</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line align-top">
                <td className="py-2"><Link className="underline" href={`/admin/orders/${r.order_id}`}>{r.orders.order_number}</Link><br /><span className="text-xs">{new Date(r.created_at).toLocaleDateString("en-IN")}</span></td>
                <td>{r.orders.ship_name}<br /><span className="text-xs">{r.orders.ship_phone}</span></td>
                <td>{r.payment_method.toUpperCase()}</td>
                <td>{formatPaise(r.amount)}</td>
                <td className="break-all">{r.transaction_reference ?? "—"}</td>
                <td>{r.payment_screenshot_path && urls[r.payment_screenshot_path]
                  ? <a className="underline" href={urls[r.payment_screenshot_path]} target="_blank" rel="noopener noreferrer">View</a> : "—"}</td>
                <td>{r.payment_status}{r.rejection_reason && <><br /><span className="text-xs">{r.rejection_reason}</span></>}</td>
                <td><PaymentActions paymentId={r.id} orderId={r.order_id} method={r.payment_method} status={r.payment_status}
                  orderStatus={r.orders.order_status} hasReference={Boolean(r.transaction_reference)} returnTo={returnTo} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="mt-6 text-sm">No payments match.</p>}
      </div>
    </>
  );
}
