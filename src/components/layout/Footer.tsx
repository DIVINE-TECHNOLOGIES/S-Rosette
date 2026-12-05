import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { getBrandLogo } from "@/lib/brand-logo";
import { getSiteContent } from "@/services/site-content";

const POLICIES = [
  { href: "/shipping-policy", label: "Shipping" },
  { href: "/returns-refunds", label: "Returns & refunds" },
  { href: "/privacy-policy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/faq", label: "FAQ" },
];
const SHOP = [
  { href: "/shop", label: "All products" },
  { href: "/shop?sort=newest", label: "New arrivals" },
  { href: "/about", label: "Our story" },
  { href: "/contact", label: "Contact us" },
];

export async function Footer() {
  const logo = getBrandLogo();
  const c = (await getSiteContent()).contact;
  const col = "text-sm text-white/70 hover:text-white";
  return (
    <footer className="scallop-top mt-24 bg-cocoa text-white">
      <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-14 sm:grid-cols-2 md:grid-cols-4">
        <div>
          {logo ? (
            <span className="inline-block bg-ivory p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt={siteConfig.name} className="h-10 w-auto" />
            </span>
          ) : (
            <p className="font-display text-3xl font-bold">{siteConfig.name}</p>
          )}
          <p className="hand !text-butter text-2xl">made by hand, with love ✿</p>
          <p className="mt-3 text-sm text-white/70">{siteConfig.tagline}</p>
        </div>
        <nav aria-label="Shop">
          <p className="mb-3 text-sm font-semibold">Shop</p>
          <ul className="space-y-2">{SHOP.map((p) => <li key={p.href}><Link href={p.href} className={col}>{p.label}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Policies">
          <p className="mb-3 text-sm font-semibold">Help &amp; policies</p>
          <ul className="space-y-2">{POLICIES.map((p) => <li key={p.href}><Link href={p.href} className={col}>{p.label}</Link></li>)}</ul>
        </nav>
        <div>
          <p className="mb-3 text-sm font-semibold">Contact</p>
          {c.email || c.phone || c.instagram ? (
            <ul className="space-y-2 text-sm text-white/70">
              {c.email && <li>{c.email}</li>}
              {c.phone && <li>{c.phone}</li>}
              {c.instagram && <li>{c.instagram}</li>}
            </ul>
          ) : (
            <Link href="/contact" className={`${col} underline`}>Contact details</Link>
          )}
          <p className="mt-6 text-xs text-white/60">We accept UPI and Cash on Delivery.</p>
        </div>
      </div>
      <div className="border-t border-white/15 py-4 text-xs text-white/60">
  <div className="mx-auto flex max-w-[1400px] flex-col items-center gap-1 px-4 md:flex-row md:justify-between">
    <span>© {new Date().getFullYear()} {siteConfig.name}. All rights reserved.</span>
    <span>Designed by Shahroz Haneef</span>
  </div>
</div>
    </footer>
  );
}
