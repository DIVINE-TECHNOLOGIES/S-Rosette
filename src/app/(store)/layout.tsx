import { CartProvider } from "@/components/cart/CartProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WelcomeIntro } from "@/components/layout/WelcomeIntro";
import { SakuraRain } from "@/components/layout/SakuraRain";
import { siteConfig, siteUrl } from "@/lib/site";
import { getBrandLogo } from "@/lib/brand-logo";
import { getSiteContent } from "@/services/site-content";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { announcement } = await getSiteContent();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", name: siteConfig.name, url: siteUrl, logo: `${siteUrl}/favicon.ico` },
      { "@type": "WebSite", name: siteConfig.name, url: siteUrl },
    ],
  };
  return (
    <CartProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[110] focus:bg-accent focus:px-4 focus:py-2 focus:text-white">Skip to main content</a>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <WelcomeIntro name={siteConfig.name} />
      <SakuraRain />
      {announcement && (
        <div className="bg-cocoa px-4 py-2 text-center text-sm font-medium text-ivory" role="note">{announcement}</div>
      )}
      <Header logo={getBrandLogo()} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <Footer />
    </CartProvider>
  );
}