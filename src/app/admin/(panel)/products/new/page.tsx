import { Flash } from "@/components/admin/Flash";
import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/admin/auth";
import { createProductAction } from "../../../actions";

export default async function NewProduct({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  const { data: collections } = await supabase.from("collections").select("id, name").order("sort_order");
  return (
    <>
      <h1 className="mb-6 text-4xl">New product</h1>
      <Flash error={sp.error} />
      <ProductForm action={createProductAction} collections={collections ?? []} submitLabel="Create draft" />
    </>
  );
}
