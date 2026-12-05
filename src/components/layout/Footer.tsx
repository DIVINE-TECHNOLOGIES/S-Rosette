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

const ICON = "h-5 w-5";
function InstagramIcon() {
  return (<svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" /></svg>);
}
function WhatsAppIcon() {
  return (<svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.5L3 21z" /><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 .7c-.9-.4-1.7-1.2-2.1-2.1l.7-1-1-2L9 8.5z" fill="currentColor" stroke="none" /></svg>);
}
function MailIcon() {
  return (<svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 7l8.5 6.5L20.5 7" /></svg>);
}
function PhoneIcon() {
  return (<svg viewBox="0 0 24 24" className={ICON} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>);
}
/** Turns what the owner typed (@handle, link or number) into a proper link. */
function instagramUrl(v: string) { return /^https?:\/\//i.test(v) ? v : `https://instagram.com/${v.replace(/^@/, "").trim()}`; }
function whatsappUrl(v: string) { return /^https?:\/\//i.test(v) ? v : `https://wa.me/${v.replace(/\D/g, "")}`; }

export async function Footer() {
  const logo = getBrandLogo();
  const c = (await getSiteContent()).contact;
  const col = "text-sm text-ink/80 hover:text-cocoa";
  return (
    <footer className="mt-24 border-t border-line bg-cream text-ink">
      <div className="mx-auto grid max-w-[1400px] gap-10 px-4 py-14 sm:grid-cols-2 md:grid-cols-4">
        <div>
          {logo ? (
            <span className="inline-block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt={siteConfig.name} className="h-10 w-auto" />
            </span>
          ) : (
            <p className="font-display text-3xl font-semibold text-cocoa">{siteConfig.name}</p>
          )}
          <p className="hand text-xl">Handcrafted, one at a time</p>
          <p className="mt-3 text-sm text-ink/80">{siteConfig.tagline}</p>
        </div>
        <nav aria-label="Shop">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-cocoa">Shop</p>
          <ul className="space-y-2">{SHOP.map((p) => <li key={p.href}><Link href={p.href} className={col}>{p.label}</Link></li>)}</ul>
        </nav>
        <nav aria-label="Policies">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-cocoa">Help &amp; policies</p>
          <ul className="space-y-2">{POLICIES.map((p) => <li key={p.href}><Link href={p.href} className={col}>{p.label}</Link></li>)}</ul>
        </nav>
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-cocoa">Contact</p>
          {c.email || c.phone || c.instagram || c.whatsapp ? (
            <>
              <ul className="space-y-2 text-sm text-ink/80">
                {c.email && <li>{c.email}</li>}
                {c.phone && <li>{c.phone}</li>}
              </ul>
              <div className="mt-4 flex items-center gap-3">
                {[
                  c.instagram && { href: instagramUrl(c.instagram), label: "Instagram", icon: <InstagramIcon /> },
                  c.whatsapp && { href: whatsappUrl(c.whatsapp), label: "WhatsApp", icon: <WhatsAppIcon /> },
                  c.email && { href: `mailto:${c.email}`, label: "Email", icon: <MailIcon /> },
                  c.phone && { href: `tel:${c.phone.replace(/[^\d+]/g, "")}`, label: "Call", icon: <PhoneIcon /> },
                ].filter(Boolean).map((l) => {
                  const x = l as { href: string; label: string; icon: React.ReactNode };
                  return (
                    <a key={x.label} href={x.href} aria-label={x.label} title={x.label}
                       target={x.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer"
                       className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-cocoa transition hover:border-cocoa hover:bg-cocoa hover:text-ivory">
                      {x.icon}
                    </a>
                  );
                })}
              </div>
            </>
          ) : (
            <Link href="/contact" className={`${col} underline`}>Contact details</Link>
          )}
          <p className="mt-6 text-xs text-ink/70">We accept UPI and Cash on Delivery.</p>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-ink/70">
        © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
      </div>
    </footer>
  );
}