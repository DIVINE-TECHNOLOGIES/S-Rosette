import "@fontsource/abril-fatface";
import type { Metadata } from "next";

// Self-hosted via npm (Fontsource): no runtime request to Google Fonts.
import "@fontsource-variable/dm-sans";
import "@fontsource/caveat/600.css";
import "@fontsource/caveat/700.css";
import "@fontsource/barlow-condensed/500.css";
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "./globals.css";
import { siteConfig, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.hero.support,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
