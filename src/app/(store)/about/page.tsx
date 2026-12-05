import type { Metadata } from "next";
import { getSiteContent } from "@/services/site-content";

export const metadata: Metadata = { title: "About" };
export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const c = await getSiteContent();
  const paras = (c.aboutText ?? "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-4xl">About</h1>
      <p className="mt-6 text-lg">{c.brandStory}</p>
      {paras.map((t, i) => <p key={i} className="mt-4 whitespace-pre-line">{t}</p>)}
    </div>
  );
}
