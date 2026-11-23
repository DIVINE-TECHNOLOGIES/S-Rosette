import { Flash } from "@/components/admin/Flash";
import { requireAdmin } from "@/lib/admin/auth";
import { saveCollectionAction } from "../../actions";

type C = { id?: string; name?: string; slug?: string; description?: string | null; sort_order?: number; is_active?: boolean };
function Row({ c, label }: { c: C; label: string }) {
  return (
    <form action={saveCollectionAction} className="grid gap-2 border border-line p-3 sm:grid-cols-6">
      {c.id && <input type="hidden" name="id" value={c.id} />}
      <input name="name" required defaultValue={c.name} placeholder="Name" aria-label="Name" className="field sm:col-span-2" />
      <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={c.slug} placeholder="slug" aria-label="Slug" className="field" />
      <input name="sortOrder" type="number" min={0} defaultValue={c.sort_order ?? 0} aria-label="Order" className="field" />
      <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="isActive" defaultChecked={c.is_active ?? true} /> Active</label>
      <button className="btn btn-outline !py-1" type="submit">{label}</button>
      <input name="description" defaultValue={c.description ?? ""} placeholder="Description (optional)" aria-label="Description" className="field sm:col-span-6" />
    </form>
  );
}

export default async function CollectionsAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  const { data } = await supabase.from("collections").select("*").order("sort_order");
  return (
    <>
      <h1 className="text-4xl">Collections</h1>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>
      <div className="space-y-3">{(data ?? []).map((c) => <Row key={c.id} c={c} label="Save" />)}</div>
      <h2 className="mb-2 mt-8 text-2xl">Add collection</h2>
      <Row c={{}} label="Add" />
    </>
  );
}
