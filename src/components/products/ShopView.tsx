import Link from "next/link";
import { ProductCard } from "@/components/products/ProductCard";
import {
  allPhoneModels,
  filterProducts,
  type ShopFilters,
  type SortKey,
} from "@/lib/product-filters";
import type { Collection, Product } from "@/types";

const PAGE_SIZE = 12;

export type ShopSearchParams = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function rupeesToPaise(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
}

const SORTS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export function ShopView({
  title,
  basePath,
  products,
  collections,
  searchParams,
  lockedCollection,
}: {
  title: string;
  basePath: string;
  products: Product[];
  collections: Collection[];
  searchParams: ShopSearchParams;
  lockedCollection?: Collection;
}) {
  const sortParam = one(searchParams.sort) as SortKey | undefined;
  const collectionSlug = one(searchParams.collection);
  const filters: ShopFilters = {
    q: one(searchParams.q),
    collectionId:
      lockedCollection?.id ??
      collections.find((c) => c.slug === collectionSlug)?.id,
    minPrice: rupeesToPaise(one(searchParams.min)),
    maxPrice: rupeesToPaise(one(searchParams.max)),
    phoneModel: one(searchParams.model) || undefined,
    inStockOnly: one(searchParams.stock) === "1",
    sort: SORTS.some((s) => s.value === sortParam) ? sortParam : "featured",
  };

  const filtered = filterProducts(products, filters);
  const page = Math.max(1, Number.parseInt(one(searchParams.page) ?? "1", 10) || 1);
  const visible = filtered.slice(0, page * PAGE_SIZE);
  const models = allPhoneModels(products);

  const nextParams = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) {
    const val = one(v);
    if (val && k !== "page") nextParams.set(k, val);
  }
  nextParams.set("page", String(page + 1));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl">{title}</h1>

      <form method="get" action={basePath} className="mt-6 grid gap-3 border border-line bg-cream p-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="lg:col-span-2">
          <span className="mb-1 block text-xs">Search</span>
          <input name="q" defaultValue={filters.q} className="field" placeholder="Name or tag" />
        </label>
        {!lockedCollection && (
          <label>
            <span className="mb-1 block text-xs">Collection</span>
            <select name="collection" defaultValue={collectionSlug ?? ""} className="field">
              <option value="">All</option>
              {collections.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          <span className="mb-1 block text-xs">Phone model</span>
          <select name="model" defaultValue={filters.phoneModel ?? ""} className="field">
            <option value="">Any</option>
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="mb-1 block text-xs">Min ₹</span>
          <input name="min" type="number" min={0} defaultValue={one(searchParams.min)} className="field" />
        </label>
        <label>
          <span className="mb-1 block text-xs">Max ₹</span>
          <input name="max" type="number" min={0} defaultValue={one(searchParams.max)} className="field" />
        </label>
        <label>
          <span className="mb-1 block text-xs">Sort</span>
          <select name="sort" defaultValue={filters.sort} className="field">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="stock" value="1" defaultChecked={filters.inStockOnly} />
          In stock only
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className="btn">Apply</button>
          <Link href={basePath} className="btn btn-outline">Reset</Link>
        </div>
      </form>

      <p className="mt-6 text-sm" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "product" : "products"}
      </p>

      {filtered.length === 0 ? (
        <div className="mt-10 border border-dashed border-line p-12 text-center">
          <p className="font-serif text-2xl text-cocoa">Nothing matches those filters</p>
          <Link href={basePath} className="btn btn-outline mt-5">Clear filters</Link>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {visible.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {visible.length < filtered.length && (
        <div className="mt-10 text-center">
          <Link href={`${basePath}?${nextParams.toString()}`} className="btn btn-outline">
            Load more
          </Link>
        </div>
      )}
    </div>
  );
}
