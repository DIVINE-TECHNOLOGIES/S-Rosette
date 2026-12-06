import type { Metadata } from "next";

// Self-hosted via npm (Fontsource): no runtime request to Google Fonts.
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/jost/300.css";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "./globals.css";
import { siteConfig, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${siteConfig.name} | Handcrafted Phone Cases`, template: `%s · ${siteConfig.name}` },
  description: siteConfig.hero.support,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: siteConfig.name, title: `${siteConfig.name} | Handcrafted Phone Cases`, description: siteConfig.hero.support, url: "/" },
  twitter: { card: "summary_large_image", title: `${siteConfig.name} | Handcrafted Phone Cases`, description: siteConfig.hero.support },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}