import { DeleteProductButton } from "@/components/admin/DeleteProduct";
import { Flash } from "@/components/admin/Flash";
import Image from "next/image";
import { storagePublicUrl } from "@/lib/supabase/config";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { ok, error } = await searchParams;
  const { supabase } = await requireAdmin();
  const { data, error: loadError } = await supabase
    .from("products")
    .select("id, name, product_images(storage_path,is_primary), price, is_published, is_archived, product_variants(stock_quantity, is_active)")
    .order("created_at", { ascending: false });
  return (
    <>
      <Flash ok={ok} error={loadError ? "Could not load products." : error} />
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <h1 className="text-4xl">Products</h1>
        <Link href="/admin/products/new" className="btn">+ Add product</Link>
      </div>
      <ul className="mt-6 divide-y divide-line border-y border-line">
        {(data ?? []).map(p => {
          const cover = p.product_images.find(i => i.is_primary)?.storage_path;
          const stock = p.product_variants.reduce((n, v) => v.is_active ? n + v.stock_quantity : n, 0);
          return (
            <li key={p.id} className="flex items-center gap-3 py-4 sm:gap-5">
              <Link href={`/admin/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3 sm:gap-5">
                <span className="relative h-20 w-16 shrink-0 overflow-hidden rounded bg-cream">
                  {cover && <Image src={storagePublicUrl(cover)} alt="" fill sizes="64px" className="object-cover" />}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block break-words font-medium underline underline-offset-4">{p.name}</span>
                  <p className="mt-1 text-sm">{formatPaise(p.price)} · {stock} in stock</p>
                  <p className="text-xs">{p.is_archived ? "Archived" : p.is_published ? "Published" : "Draft"}</p>
                </div>
                <span className="hidden text-sm underline sm:block">Edit</span>
              </Link>
              <DeleteProductButton id={p.id} name={p.name} />
            </li>
          );
        })}
      </ul>
      {!loadError && (data ?? []).length === 0 && <p className="mt-6 text-sm">No products yet.</p>}
    </>
  );
}
