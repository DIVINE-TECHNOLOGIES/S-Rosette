import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";
import { ORDER_STATUSES } from "@/types";

type SP = { q?: string; status?: string; pay?: string; from?: string; review?: string };
const PAY = ["pending", "authorized", "captured", "failed", "refunded", "not_applicable"];

export default async function OrdersAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  let q = supabase
    .from("orders")
    .select("id, order_number, ship_name, ship_phone, total_amount, payment_method, payment_status, order_status, needs_review, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (sp.status && ORDER_STATUSES.includes(sp.status as never)) q = q.eq("order_status", sp.status);
  if (sp.pay && PAY.includes(sp.pay)) q = q.eq("payment_status", sp.pay);
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) q = q.gte("created_at", sp.from);
  if (sp.review === "1") q = q.eq("needs_review", true);
  // Strip PostgREST filter syntax characters so search input can't alter the query.
  const term = sp.q?.replace(/[^\p{L}\p{N}@.\s-]/gu, "").trim();
  if (term) q = q.or(`order_number.ilike.%${term}%,ship_name.ilike.%${term}%,ship_phone.ilike.%${term}%,ship_email.ilike.%${term}%`);

  const { data } = await q;
  return (
    <>
      <h1 className="text-4xl">Orders</h1>
      <form method="get" className="mt-6 grid gap-3 border border-line bg-cream p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input name="q" defaultValue={sp.q} placeholder="Order no., name, phone, email" aria-label="Search" className="field lg:col-span-2" />
        <select name="status" defaultValue={sp.status ?? ""} aria-label="Order status" className="field"><option value="">Any status</option>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="pay" defaultValue={sp.pay ?? ""} aria-label="Payment status" className="field"><option value="">Any payment</option>{PAY.map((s) => <option key={s}>{s}</option>)}</select>
        <input name="from" type="date" defaultValue={sp.from} aria-label="From date" className="field" />
        <button className="btn" type="submit">Filter</button>
      </form>
      <table className="mt-6 w-full text-left text-sm">
        <thead><tr className="border-b border-line"><th className="py-2">Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>
          {(data ?? []).map((o) => (
            <tr key={o.id} className="border-b border-line">
              <td className="py-2"><Link className="underline" href={`/admin/orders/${o.id}`}>{o.order_number}</Link>{o.needs_review && <span className="ml-1 text-danger" title="Needs review">⚠</span>}</td>
              <td>{o.ship_name}<br /><span className="text-xs">{o.ship_phone}</span></td>
              <td>{formatPaise(o.total_amount)}</td>
              <td>{o.payment_method === "cod" ? "COD" : "Online"} · {o.payment_status}</td>
              <td>{o.order_status}</td>
              <td>{new Date(o.created_at).toLocaleDateString("en-IN")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(data ?? []).length === 0 && <p className="mt-6 text-sm">No orders match.</p>}
    </>
  );
}
