import { WelcomeIntro } from "@/components/layout/WelcomeIntro";
import { siteConfig } from "@/lib/site";
import { CartProvider } from "@/components/cart/CartProvider";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { getBrandLogo } from "@/lib/brand-logo";
import { getSiteContent } from "@/services/site-content";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { announcement } = await getSiteContent();
  return (
    <CartProvider>
      <WelcomeIntro name={siteConfig.name} />
      {announcement && (
        <div className="bg-cocoa px-4 py-2 text-center text-sm font-medium text-ivory" role="note">{announcement}</div>
      )}
      <Header logo={getBrandLogo()} />
      <main className="flex-1">{children}</main>
      <Footer />
    </CartProvider>
  );
}
