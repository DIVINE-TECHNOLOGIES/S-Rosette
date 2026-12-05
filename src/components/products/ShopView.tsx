import Link from "next/link";
import { Squiggle } from "@/components/ui/Doodles";
import { CollectionCircles } from "@/components/products/CollectionCircles";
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

  const link = (over: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      const val = one(v);
      if (val && k !== "page") q.set(k, val);
    }
    for (const [k, v] of Object.entries(over)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const qs = q.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  const sortLabel = SORTS.find((x) => x.value === filters.sort)?.label ?? "Featured";

  return (
    <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-10 md:px-6">
      <p className="hand text-center text-2xl">pressed, pasted &amp; made by hand</p>
      <h1 className="text-center text-4xl md:text-5xl">{title}</h1>
      <Squiggle className="mx-auto mt-2 h-3 w-40" />

      <div className="mt-8">
        <CollectionCircles collections={collections} products={products} activeSlug={lockedCollection?.slug ?? collectionSlug ?? null} />
      </div>

      <div className="mt-8 flex items-start justify-between gap-3 border-b-2 border-dashed border-line pb-4">
        <details className="relative">
          <summary className="pill">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
            Filters
          </summary>
          <form method="get" action={basePath} className="absolute left-0 z-20 mt-2 grid w-[min(92vw,520px)] grid-cols-2 gap-3 border border-line bg-white p-4 shadow-lg">
            {one(searchParams.sort) && <input type="hidden" name="sort" value={one(searchParams.sort)} />}
            <label className="col-span-2">
              <span className="mb-1 block text-xs">Search</span>
              <input name="q" defaultValue={filters.q} className="field" placeholder="Name or tag" />
            </label>
            {!lockedCollection && (
              <label>
                <span className="mb-1 block text-xs">Collection</span>
                <select name="collection" defaultValue={collectionSlug ?? ""} className="field">
                  <option value="">All</option>
                  {collections.map((c) => (<option key={c.id} value={c.slug}>{c.name}</option>))}
                </select>
              </label>
            )}
            <label>
              <span className="mb-1 block text-xs">Phone model</span>
              <select name="model" defaultValue={filters.phoneModel ?? ""} className="field">
                <option value="">Any</option>
                {models.map((m) => (<option key={m} value={m}>{m}</option>))}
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
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" name="stock" value="1" defaultChecked={filters.inStockOnly} /> In stock only
            </label>
            <div className="col-span-2 flex gap-2">
              <button type="submit" className="btn">Apply</button>
              <Link href={basePath} className="btn btn-outline">Reset</Link>
            </div>
          </form>
        </details>

        <details className="relative">
          <summary className="pill" aria-label={`Sort: ${sortLabel}`}>
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M8 4v16M8 20l-3-3M8 20l3-3M16 20V4M16 4l-3 3M16 4l3 3" /></svg>
            <span className="hidden sm:inline">{sortLabel}</span>
          </summary>
          <ul className="absolute right-0 z-20 mt-2 w-56 border border-line bg-white py-1 shadow-lg">
            {SORTS.map((x) => (
              <li key={x.value}>
                <Link href={link({ sort: x.value })} className={`block px-4 py-2 text-sm hover:bg-cream ${x.value === filters.sort ? "font-semibold text-accent" : ""}`}>{x.label}</Link>
              </li>
            ))}
          </ul>
        </details>
      </div>

      {(filters.phoneModel || filters.q) && (
        <p className="border-b border-line py-3 text-sm">
          {filters.phoneModel && <>Model: <Link href={link({ model: undefined })} className="font-medium text-accent">{filters.phoneModel} ×</Link>{" "}</>}
          {filters.q && <>Search: <Link href={link({ q: undefined })} className="font-medium text-accent">{filters.q} ×</Link></>}
        </p>
      )}

      <p className="mt-4 text-sm text-ink/60" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "product" : "products"}
      </p>

      {filtered.length === 0 ? (
        <div className="mt-10 border border-dashed border-line p-12 text-center">
          <p className="font-display text-2xl text-cocoa">Nothing matches those filters</p>
          <Link href={basePath} className="btn btn-outline mt-5">Clear filters</Link>
        </div>
      ) : (
        <div className="scrap-grid mt-6 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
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
