import Image from "next/image";
import { notFound } from "next/navigation";
import { Flash } from "@/components/admin/Flash";
import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";
import { storagePublicUrl } from "@/lib/supabase/config";
import {
  addVariantAction, archiveProductAction, deleteImageAction, setPrimaryImageAction,
  updateImageAction, updateProductAction, updateVariantAction, uploadImageAction,
} from "../../../actions";

export default async function EditProduct({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const [{ supabase }, { id }, sp] = await Promise.all([requireAdmin(), params, searchParams]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const [{ data: p }, { data: collections }] = await Promise.all([
    supabase.from("products").select("*, product_images(*), product_variants(*)").eq("id", id).maybeSingle(),
    supabase.from("collections").select("id, name").order("sort_order"),
  ]);
  if (!p) notFound();

  const images = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order);
  const variants = [...p.product_variants].sort((a, b) => a.phone_model.localeCompare(b.phone_model));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">{p.name}</h1>
        <span className="text-sm">{p.is_archived ? "Archived" : p.is_published ? "Published" : "Draft"}</span>
      </div>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <section className="mt-6"><h2 className="mb-3 text-2xl">Details</h2>
        <ProductForm action={updateProductAction} collections={collections ?? []} values={p} submitLabel="Save changes" />
        <form action={archiveProductAction} className="mt-4">
          <input type="hidden" name="id" value={p.id} />
          {p.is_archived
            ? <><input type="hidden" name="restore" value="1" /><button className="btn btn-outline" type="submit">Restore as draft</button></>
            : <button className="btn btn-outline" type="submit">Archive product</button>}
        </form>
        {p.is_published && <p className="mt-2 text-sm"><a className="underline" href={`/products/${p.slug}`} target="_blank" rel="noreferrer">View on storefront</a></p>}
        {!p.is_published && <p className="mt-2 text-xs">Preview: publish to view it on the storefront, or unpublish again afterwards.</p>}
      </section>

      <section className="mt-12"><h2 className="mb-3 text-2xl">Images</h2>
        <form action={uploadImageAction} className="mb-6 flex flex-wrap items-end gap-3">
          <input type="hidden" name="productId" value={p.id} />
          <label><span className="mb-1 block text-sm">Add images (JPEG/PNG/WebP/AVIF, ≤5 MB)</span>
            <input type="file" name="files" multiple accept="image/jpeg,image/png,image/webp,image/avif" required className="field" /></label>
          <label><span className="mb-1 block text-sm">Alt text</span><input name="altText" className="field" /></label>
          <label><span className="mb-1 block text-sm">Colour shown (optional)</span><input name="colour" placeholder="e.g. Sage" className="field" /></label>
          <button className="btn" type="submit">Upload</button>
        </form>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((i) => (
            <li key={i.id} className="border border-line p-3">
              <div className="relative aspect-[4/5] bg-cream">
                <Image src={storagePublicUrl(i.storage_path)} alt={i.alt_text ?? ""} fill sizes="300px" className="object-cover" />
              </div>
              {i.is_primary && <p className="mt-2 text-xs font-medium">Primary image</p>}
              <form action={updateImageAction} className="mt-2 space-y-2">
                <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="imageId" value={i.id} />
                <input name="altText" defaultValue={i.alt_text ?? ""} placeholder="Alt text" aria-label="Alt text" className="field" />
                <input name="colour" defaultValue={i.colour ?? ""} placeholder="Colour (matches a variant colour)" aria-label="Colour" className="field" />
                <input name="sortOrder" type="number" defaultValue={i.sort_order} aria-label="Display order" className="field" />
                <button className="btn btn-outline !py-1" type="submit">Save</button>
              </form>
              <div className="mt-2 flex gap-2">
                {!i.is_primary && <form action={setPrimaryImageAction}><input type="hidden" name="productId" value={p.id} /><input type="hidden" name="imageId" value={i.id} /><button className="text-xs underline" type="submit">Make primary</button></form>}
                <form action={deleteImageAction}><input type="hidden" name="productId" value={p.id} /><input type="hidden" name="imageId" value={i.id} /><button className="text-xs underline" type="submit">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
        {images.length === 0 && <p className="text-sm">No images yet. A primary image is required to publish.</p>}
      </section>

      <section className="mt-12"><h2 className="mb-3 text-2xl">Variants &amp; stock</h2>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-line"><th className="py-2">Phone model</th><th>SKU</th><th>Price</th><th>Stock</th><th>Active</th><th /></tr></thead>
          <tbody>
            {variants.map((v) => (
              <tr key={v.id} className="border-b border-line">
                <td className="py-2">{v.phone_model}{v.colour ? ` / ${v.colour}` : ""}</td>
                <td>{v.sku ?? "—"}</td>
                <td>{formatPaise(v.price_override ?? p.price)}</td>
                <td colSpan={3}>
                  <form action={updateVariantAction} className="flex items-center gap-3">
                    <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="variantId" value={v.id} />
                    <input name="stockQuantity" type="number" min={0} defaultValue={v.stock_quantity} aria-label={`Stock for ${v.phone_model}`} className="field !w-24" />
                    <label className="flex items-center gap-1"><input type="checkbox" name="isActive" defaultChecked={v.is_active} /> Active</label>
                    <button className="btn btn-outline !py-1" type="submit">Update</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <form action={addVariantAction} className="mt-6 grid max-w-2xl gap-3 sm:grid-cols-2">
          <input type="hidden" name="productId" value={p.id} />
          <label><span className="mb-1 block text-sm">Phone model</span><input name="phoneModel" required className="field" /></label>
          <label><span className="mb-1 block text-sm">Colour (optional)</span><input name="colour" className="field" /></label>
          <label><span className="mb-1 block text-sm">SKU (optional, unique)</span><input name="sku" className="field" /></label>
          <label><span className="mb-1 block text-sm">Stock</span><input name="stockQuantity" type="number" min={0} defaultValue={0} required className="field" /></label>
          <label><span className="mb-1 block text-sm">Price override ₹ (optional)</span><input name="priceOverride" inputMode="decimal" className="field" /></label>
          <div className="flex items-end"><button className="btn" type="submit">Add variant</button></div>
        </form>
      </section>
    </>
  );
}
