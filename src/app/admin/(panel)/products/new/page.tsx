import { Flash } from "@/components/admin/Flash";
import { AddProductForm } from "@/components/admin/AddProductForm";
import { requireAdmin } from "@/lib/admin/auth";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  const { data: collections, error } = await supabase.from("collections").select("id, name").order("sort_order");
  return (
    <>
      <h1 className="mb-6 text-4xl">Add product</h1>
      <Flash error={error ? "Could not load collections. Refresh to try again." : sp.error} />
      <AddProductForm collections={collections ?? []} />
    </>
  );
}
