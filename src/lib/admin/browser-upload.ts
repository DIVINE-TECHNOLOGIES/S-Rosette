"use client";

import { createClient } from "@supabase/supabase-js";
import { createUploadTicketsAction, type UploadRequest } from "@/app/admin/actions";

const MAX_SIDE = 1800;

/** Shrinks a phone photo to a web-friendly size (usually 200-500 KB) so it uploads fast and the shop loads fast. */
export async function prepareImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/avif") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size < 600 * 1024) { bmp.close(); return file; }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) { bmp.close(); return file; }
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const tryType = (type: string, q?: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
    let blob = await tryType("image/webp", 0.85);
    if (!blob || blob.type !== "image/webp") blob = await tryType(file.type === "image/png" ? "image/png" : "image/jpeg", 0.86);
    if (!blob || blob.size >= file.size && scale === 1) return file;
    const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: blob.type });
  } catch {
    return file; // if the browser can't resize it, upload as is
  }
}

export type UploadItem = { file: File; kind: "image" | "video" };

/** Uploads files straight from the browser to storage. Returns the stored paths in the same order. */
export async function uploadFiles(items: UploadItem[]): Promise<{ ok: true; paths: string[] } | { ok: false; error: string }> {
  if (items.length === 0) return { ok: true, paths: [] };
  // Decode one photo at a time to avoid exhausting memory on mobile.
  const prepared: UploadItem[] = [];
  for (const { kind, file } of items) {
    prepared.push({ kind, file: kind === "image" ? await prepareImage(file) : file });
  }
  const reqs: UploadRequest[] = prepared.map((p) => ({ kind: p.kind, type: p.file.type, size: p.file.size }));
  const res = await createUploadTicketsAction(reqs);
  if (!res.ok) return res;
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  for (let i = 0; i < prepared.length; i++) {
    const t = res.tickets[i];
    const { error } = await client.storage.from(t.bucket).uploadToSignedUrl(t.path, t.token, prepared[i].file, { contentType: prepared[i].file.type });
    if (error) return { ok: false, error: "A file didn't upload. Check your internet and try again." };
  }
  return { ok: true, paths: res.tickets.map((t) => t.path) };
}
