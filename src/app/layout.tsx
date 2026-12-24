import type { Metadata } from "next";
// Self-hosted via npm (Fontsource): no runtime request to Google Fonts.
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/600.css";
import "@fontsource/jost/300.css";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "@fontsource/special-elite/400.css";
import "./globals.css";
import { siteConfig, siteUrl } from "@/lib/site";

const DESCRIPTION =
  "Handcrafted phone cases made with love. Explore pearl, floral and charm designs that hold a little piece of your personality.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${siteConfig.name} | Handcrafted Phone Cases`, template: `%s · ${siteConfig.name}` },
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  alternates: { canonical: "/", languages: { "en-IN": "/" } },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: `${siteConfig.name} | Handcrafted Phone Cases`,
    description: DESCRIPTION,
    url: "/",
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: `${siteConfig.name} | Handcrafted Phone Cases`, description: DESCRIPTION },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}