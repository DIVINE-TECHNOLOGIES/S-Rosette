"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addUploadedPhotosAction, setProductVideoAction } from "@/app/admin/actions";
import { uploadFiles } from "@/lib/admin/browser-upload";

export function MediaManager({ productId, hasVideo }: { productId: string; hasVideo: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const [colour, setColour] = useState("");

  const run = (files: File[], kind: "image" | "video") => start(async () => {
    setMsg("Uploading… please wait.");
    try {
      const up = await uploadFiles(files.map((file) => ({ file, kind })));
      if (!up.ok) return setMsg(up.error);
      const res = kind === "image"
        ? await addUploadedPhotosAction(productId, up.paths.map((path) => ({ path, colour })))
        : await setProductVideoAction(productId, up.paths[0]);
      setMsg(res.ok ? "Saved." : res.error ?? "Something went wrong.");
      router.refresh();
    } catch {
      setMsg("Connection lost. Refresh to check your changes.");
    }
  });

  return (
    <div className="grid max-w-2xl gap-4">
      <label><span className="mb-1 block text-sm">Photo colour (optional, set before choosing photos)</span>
        <input className="field" disabled={pending} maxLength={40} value={colour} onChange={(e) => setColour(e.target.value)} placeholder="e.g. Sage" /></label>
      <label><span className="mb-1 block text-sm">Add more photos</span>
        <input type="file" multiple disabled={pending} accept="image/jpeg,image/png,image/webp,image/avif" className="field"
          onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) run(f, "image"); }} /></label>
      <label><span className="mb-1 block text-sm">{hasVideo ? "Replace the video" : "Add a video"} (up to 30 MB)</span>
        <input type="file" disabled={pending} accept="video/mp4,video/webm,video/quicktime" className="field"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run([f], "video"); }} /></label>
      {hasVideo && <button type="button" disabled={pending} className="btn btn-outline w-fit" onClick={() => start(async () => { const r = await setProductVideoAction(productId, null); setMsg(r.ok ? "Video removed." : r.error ?? "Error"); router.refresh(); })}>Remove video</button>}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
