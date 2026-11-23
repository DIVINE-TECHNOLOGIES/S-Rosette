import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";

export default async function ProductsAdmin() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase
    .from("products")
    .select("id, name, slug, price, is_published, is_archived, product_variants(stock_quantity, is_active)")
    .order("created_at", { ascending: false });
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-4xl">Products</h1>
        <Link href="/admin/products/new" className="btn">New product</Link>
      </div>
      <table className="mt-6 w-full text-left text-sm">
        <thead><tr className="border-b border-line"><th className="py-2">Name</th><th>Price</th><th>Status</th><th>Stock</th></tr></thead>
        <tbody>
          {(data ?? []).map((p) => (
            <tr key={p.id} className="border-b border-line">
              <td className="py-2"><Link className="underline" href={`/admin/products/${p.id}`}>{p.name}</Link></td>
              <td>{formatPaise(p.price)}</td>
              <td>{p.is_archived ? "Archived" : p.is_published ? "Published" : "Draft"}</td>
              <td>{p.product_variants.filter((v) => v.is_active).reduce((n, v) => n + v.stock_quantity, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(data ?? []).length === 0 && <p className="mt-6 text-sm">No products yet.</p>}
    </>
  );
}
