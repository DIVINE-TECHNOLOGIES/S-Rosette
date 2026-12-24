"use client";

import { useEffect, useRef, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createFullProductAction } from "@/app/admin/actions";
import { uploadFiles } from "@/lib/admin/browser-upload";
import { COMMON_COLOURS, PHONE_MODELS } from "@/lib/phone_model";

type Collection = { id: string; name: string };
type Colour = { id: number; name: string; photo: File | null };

const IMG = "image/jpeg,image/png,image/webp,image/avif";
const VID = "video/mp4,video/webm,video/quicktime";

function Preview({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} alt="" className="h-20 w-20 rounded object-cover" />;
}

export function AddProductForm({ collections }: { collections: Collection[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [compare, setCompare] = useState("");
  const [collectionId, setCollectionId] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [video, setVideo] = useState<File | null>(null);
  const [colours, setColours] = useState<Colour[]>([]);
  const [nextId, setNextId] = useState(1);
  const [models, setModels] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>("Apple");
  const [custom, setCustom] = useState("");
  const [stock, setStock] = useState("10");
  const [publish, setPublish] = useState(true);

  const q = query.trim().toLowerCase();
  const groups = PHONE_MODELS.map((g) => ({ ...g, shown: q ? g.models.filter((m) => m.toLowerCase().includes(q) || g.company.toLowerCase().includes(q)) : g.models })).filter((g) => g.shown.length);
  const known = useMemo(() => new Set(PHONE_MODELS.flatMap((g) => g.models)), []);
  const extra = [...models].filter((m) => !known.has(m));

  const toggle = (m: string) => setModels((s) => { const n = new Set(s); if (n.has(m)) n.delete(m); else n.add(m); return n; });
  const toggleAll = (list: string[]) => setModels((s) => { const n = new Set(s); const all = list.every((m) => n.has(m)); list.forEach((m) => (all ? n.delete(m) : n.add(m))); return n; });
  const addCustom = () => { const v = custom.trim(); if (v) { setModels((s) => new Set(s).add(v)); setCustom(""); } };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Please enter the product name.");
    if (!price.trim()) return setError("Please enter the price.");
    if (photos.length === 0 && !colours.some((c) => c.photo)) return setError("Please add at least one photo.");
    if (models.size === 0) return setError("Please pick at least one phone model at the bottom.");
    if (custom.trim()) return setError("Press Add beside the other model or clear that field.");
    const cols = colours;
    if (cols.some(c => !c.name.trim())) return setError("Name each colour or delete the empty row.");
    if (new Set(cols.map(c => c.name.trim().toLowerCase())).size !== cols.length) return setError("A colour is listed twice.");
    if (new Set([...models].map(m => m.toLowerCase())).size !== models.size) return setError("A phone model is listed twice.");
    const amount = /^\d+(\.\d{1,2})?$/;
    if (!amount.test(price.trim()) || Number(price) <= 0 || Number(price) > 1000000) return setError("Enter a selling price between ₹0.01 and ₹10,00,000.");
    if (compare.trim() && (!amount.test(compare.trim()) || Number(compare) <= Number(price) || Number(compare) > 1000000)) return setError("Enter an old price higher than the selling price, up to ₹10,00,000, or leave it blank.");
    start(async () => {
      try {
        setBusy("Uploading files… please keep this page open.");
        const items = [
          ...photos.map((file) => ({ file, kind: "image" as const })),
          ...cols.filter((c) => c.photo).map((c) => ({ file: c.photo as File, kind: "image" as const })),
          ...(video ? [{ file: video, kind: "video" as const }] : []),
        ];
        const up = await uploadFiles(items);
        if (!up.ok) { setBusy(""); return setError(up.error); }
        let i = 0;
        const photoPaths = photos.map(() => up.paths[i++]);
        const colourInput = cols.map((c) => ({ name: c.name.trim(), photoPath: c.photo ? up.paths[i++] : null }));
        const videoPath = video ? up.paths[i++] : null;
        setBusy("Saving the product…");
        const res = await createFullProductAction({
          name, description, price, compareAtPrice: compare, collectionId, publish,
          stock: Number(stock || 0), models: [...models], colours: colourInput, photoPaths, videoPath,
        });
        setBusy("");
        if (!res.ok) return setError(res.error);
        router.push(`/admin/products?ok=${encodeURIComponent(res.published ? `"${name}" is now live on the website.` : `"${name}" was saved (hidden from the website).`)}`);
      } catch {
        setBusy("");
        setError("Connection lost. Check Products before trying again.");
      }
    });
  }

  const card = "rounded-lg border border-line bg-white/70 p-5";
  return (
    <form onSubmit={submit} className="max-w-3xl">
      <fieldset disabled={pending} className="grid min-w-0 gap-6">
      <section className={card}>
        <h2 className="mb-3 text-2xl">1. About the product</h2>
        <label className="block"><span className="mb-1 block text-sm">Product name</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pressed Daisy Case" maxLength={150} /></label>
        <label className="mt-3 block"><span className="mb-1 block text-sm">Description (optional)</span>
          <textarea className="field" maxLength={5000} rows={4} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
        <label className="mt-3 block"><span className="mb-1 block text-sm">Collection</span>
          <select className="field" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">No collection</option>
            {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>
      </section>

      <section className={card}>
        <h2 className="mb-3 text-2xl">2. Price</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="mb-1 block text-sm">Selling price (₹)</span>
            <input className="field" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="499" /></label>
          <label><span className="mb-1 block text-sm">Old price (₹) – shown crossed out (optional)</span>
            <input className="field" inputMode="decimal" value={compare} onChange={(e) => setCompare(e.target.value)} placeholder="799" /></label>
        </div>
      </section>

      <section className={card}>
        <h2 className="mb-3 text-2xl">3. Photos &amp; video</h2>
        <label className="block"><span className="mb-1 block text-sm">Photos (up to 20, first photo is the cover)</span>
          <input type="file" accept={IMG} multiple className="field" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = "";
            if (photos.length + f.length > 20) return setError("Choose up to 20 photos.");
            setError("");
            setPhotos((p) => [...p, ...f]); }} /></label>
        {photos.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-3">
            {photos.map((f, i) => (
              <li key={i} className="relative">
                <Preview file={f} />
                {i === 0 && <span className="absolute left-0 top-0 rounded-br bg-white/90 px-1 text-[10px]">Main</span>}
                <button type="button" aria-label="Remove photo" onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 h-6 w-6 rounded-full bg-white text-sm shadow">×</button>
              </li>
            ))}
          </ul>
        )}
        <label className="mt-4 block"><span className="mb-1 block text-sm">Video (optional, up to 30 MB)</span>
          <input type="file" accept={VID} className="field" onChange={(e) => { setVideo(e.target.files?.[0] ?? null); e.target.value = ""; }} /></label>
        {video && <p className="mt-1 text-sm">{video.name} <button type="button" className="underline" onClick={() => setVideo(null)}>remove</button></p>}
      </section>

      <section className={card}>
        <h2 className="mb-1 text-2xl">4. Colours <span className="text-base">(only if it comes in colours)</span></h2>
        <p className="mb-3 text-sm">Skip this if there is just one version. Each colour can have its own photo.</p>
        <ul className="grid gap-3">
          {colours.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3">
              <input className="field !w-44" aria-label="Colour name" maxLength={40} list="colour-list" placeholder="Colour name" value={c.name} onChange={(e) => setColours((l) => l.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))} />
              {c.photo ? <><Preview file={c.photo} /><button type="button" className="text-sm underline" onClick={() => setColours((l) => l.map((x) => (x.id === c.id ? { ...x, photo: null } : x)))}>remove photo</button></>
                : <input type="file" accept={IMG} aria-label="Colour photo" className="max-w-full text-sm" onChange={(e) => { const f = e.target.files?.[0] ?? null; setColours((l) => l.map((x) => (x.id === c.id ? { ...x, photo: f } : x))); }} />}
              <button type="button" className="text-sm underline" onClick={() => setColours((l) => l.filter((x) => x.id !== c.id))}>Delete colour</button>
            </li>
          ))}
        </ul>
        <datalist id="colour-list">{COMMON_COLOURS.map((c) => <option key={c} value={c} />)}</datalist>
        <button type="button" disabled={colours.length >= 30} className="btn btn-outline mt-3" onClick={() => { setColours((l) => [...l, { id: nextId, name: "", photo: null }]); setNextId((n) => n + 1); }}>+ Add a colour</button>
      </section>

      <section className={card}>
        <h2 className="mb-1 text-2xl">5. Which phones is it for?</h2>
        <p className="mb-3 text-sm">Open a company and tick the models. “Select all” ticks the visible models for that company.</p>
        <input className="field mb-3" aria-label="Search companies and models" onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} placeholder="Search, e.g. iPhone 15 or Samsung" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="max-h-96 overflow-y-auto rounded border border-line">
          {groups.map((g) => {
            const count = g.models.filter((m) => models.has(m)).length;
            const isOpen = q ? true : open === g.company;
            return (
              <div key={g.company} className="border-b border-line last:border-0">
                <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left" onClick={() => setOpen(isOpen && !q ? null : g.company)} aria-expanded={isOpen}>
                  <span className="font-medium">{g.company}</span>
                  <span className="text-sm">{count > 0 ? `${count} selected · ` : ""}{isOpen ? "▲" : "▼"}</span>
                </button>
                {isOpen && (
                  <div className="px-3 pb-3">
                    <button type="button" className="mb-2 text-sm underline" onClick={() => toggleAll(g.shown)}>{g.shown.every((m) => models.has(m)) ? "Clear all" : "Select all"}</button>
                    <div className="grid gap-1 sm:grid-cols-2">
                      {g.shown.map((m) => <label key={m} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={models.has(m)} onChange={() => toggle(m)} /> {m}</label>)}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {groups.length === 0 && <p className="p-3 text-sm">No match. Add it below as “Other model”.</p>}
        </div>
        <div className="mt-3 flex gap-2">
          <input className="field" maxLength={80} aria-label="Other model" placeholder="Other model not in the list" value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
          <button type="button" className="btn btn-outline" onClick={addCustom}>Add</button>
        </div>
        {extra.length > 0 && <p className="mt-2 text-sm">Added: {extra.map((m) => <button key={m} type="button" className="mr-2 underline" onClick={() => toggle(m)}>{m} ×</button>)}</p>}
        <p className="mt-3 text-sm font-medium">{models.size} model{models.size === 1 ? "" : "s"} selected</p>
        <label className="mt-3 block"><span className="mb-1 block text-sm">Stock per {colours.length ? "model and colour combination" : "model"}</span>
          <input className="field !w-32" type="number" required max={100000} min={0} value={stock} onChange={(e) => setStock(e.target.value)} /></label>
        <p className="mt-2 text-sm">Total stock across all options: {models.size * Math.max(1, colours.length) * Number(stock)} pieces</p>
      </section>

      <section className={card}>
        <label className="flex items-center gap-2"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Show on the website right away</label>
      </section>

      {error && <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {busy && <p role="status" className="text-sm">{busy}</p>}
      <button className="btn w-fit" type="submit" disabled={pending}>{pending ? "Please wait…" : publish ? "Add product" : "Save draft"}</button>
      </fieldset>
    </form>
  );
}
