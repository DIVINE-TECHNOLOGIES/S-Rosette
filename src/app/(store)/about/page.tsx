import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-4xl">About</h1>
      <p className="mt-6 text-lg">{siteConfig.brandStory}</p>
      <p className="mt-6 border border-dashed border-line bg-cream p-4 text-sm">
        The full brand story will be added once the store owner supplies it.
      </p>
    </div>
  );
}
