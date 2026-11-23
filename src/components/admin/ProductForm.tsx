type Collection = { id: string; name: string };
type Values = {
  id?: string; name?: string; slug?: string; short_description?: string | null; description?: string | null;
  price?: number; compare_at_price?: number | null; collection_id?: string | null; tags?: string[];
  is_featured?: boolean; is_published?: boolean;
};
const rupees = (p?: number | null) => (p == null ? "" : String(p / 100));

export function ProductForm({ action, collections, values = {}, submitLabel }: {
  action: (f: FormData) => Promise<void>; collections: Collection[]; values?: Values; submitLabel: string;
}) {
  return (
    <form action={action} className="grid max-w-2xl gap-4">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <label><span className="mb-1 block text-sm">Name</span><input name="name" required defaultValue={values.name} className="field" /></label>
      <label><span className="mb-1 block text-sm">Slug (URL)</span><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={values.slug} className="field" /></label>
      <label><span className="mb-1 block text-sm">Short description</span><input name="shortDescription" defaultValue={values.short_description ?? ""} className="field" /></label>
      <label><span className="mb-1 block text-sm">Description</span><textarea name="description" rows={5} defaultValue={values.description ?? ""} className="field" /></label>
      <div className="grid grid-cols-2 gap-4">
        <label><span className="mb-1 block text-sm">Price (₹)</span><input name="price" required inputMode="decimal" defaultValue={rupees(values.price)} className="field" /></label>
        <label><span className="mb-1 block text-sm">Compare-at price (₹, optional)</span><input name="compareAtPrice" inputMode="decimal" defaultValue={rupees(values.compare_at_price)} className="field" /></label>
      </div>
      <label><span className="mb-1 block text-sm">Collection</span>
        <select name="collectionId" defaultValue={values.collection_id ?? ""} className="field">
          <option value="">None</option>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
      <label><span className="mb-1 block text-sm">Tags (comma separated)</span><input name="tags" defaultValue={(values.tags ?? []).join(", ")} className="field" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" name="isFeatured" defaultChecked={values.is_featured} /> Featured</label>
      {values.id && (
        <label className="flex items-center gap-2"><input type="checkbox" name="isPublished" defaultChecked={values.is_published} /> Published (needs a primary image)</label>
      )}
      <button className="btn w-fit" type="submit">{submitLabel}</button>
    </form>
  );
}
