import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";

const LOW_STOCK = 2;

export default async function Overview() {
  const { supabase } = await requireAdmin();
  const head = { count: "exact" as const, head: true };
  const [total, awaiting, active, low, review, paidRows, toVerify] = await Promise.all([
    supabase.from("orders").select("id", head),
    supabase.from("orders").select("id", head).in("order_status", ["placed", "confirmed", "processing"]),
    supabase.from("products").select("id", head).eq("is_published", true),
    supabase.from("product_variants").select("id", head).eq("is_active", true).lte("stock_quantity", LOW_STOCK),
    supabase.from("orders").select("id", head).eq("needs_review", true),
    // Only money confirmed by the owner (UPI approved, COD collected) counts as revenue.
    supabase.from("payments").select("amount").eq("payment_status", "paid"),
    supabase.from("payments").select("id", head).eq("payment_method", "upi").eq("payment_status", "submitted"),
  ]);
  const revenue = (paidRows.data ?? []).reduce((n, o) => n + o.amount, 0);

  const cards: [string, string | number, string?][] = [
    ["Total orders", total.count ?? 0, "/admin/orders"],
    ["Awaiting action", awaiting.count ?? 0, "/admin/orders?status=placed"],
    ["Active products", active.count ?? 0, "/admin/products"],
    [`Low-stock variants (≤${LOW_STOCK})`, low.count ?? 0, "/admin/products"],
    ["UPI payments to verify", toVerify.count ?? 0, "/admin/payments?status=submitted"],
    ["Verified revenue", formatPaise(revenue)],
  ];

  return (
    <>
      <h1 className="text-4xl">Overview</h1>
      {(review.count ?? 0) > 0 && (
        <p role="alert" className="mt-4 border border-danger p-3 text-sm text-danger">
          {review.count} order(s) need your review (flagged for review).{" "}
          <Link href="/admin/orders?review=1" className="underline">View</Link>
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value, href]) => (
          <div key={label} className="border border-line bg-cream p-5">
            <p className="text-sm">{label}</p>
            <p className="mt-1 font-serif text-4xl text-cocoa">{value}</p>
            {href && <Link href={href} className="text-xs underline">View</Link>}
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs">Revenue counts only payments you have verified (UPI approved) or recorded as collected (COD).</p>
    </>
  );
}
