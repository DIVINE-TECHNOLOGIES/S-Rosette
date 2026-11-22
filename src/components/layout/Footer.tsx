import Link from "next/link";
import { siteConfig } from "@/lib/site";

const POLICIES = [
  { href: "/shipping-policy", label: "Shipping" },
  { href: "/returns-refunds", label: "Returns & refunds" },
  { href: "/privacy-policy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/faq", label: "FAQ" },
];

export function Footer() {
  const c = siteConfig.contact;
  return (
    <footer className="mt-24 bg-cocoa text-ivory">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-3">
        <div>
          <p className="font-serif text-2xl">{siteConfig.name}</p>
          <p className="mt-2 text-sm text-ivory/80">{siteConfig.tagline}</p>
        </div>
        <nav aria-label="Policies" className="text-sm">
          <p className="mb-2 font-medium">Information</p>
          <ul className="space-y-1">
            {POLICIES.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="text-ivory/80 hover:text-ivory">
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="text-sm">
          <p className="mb-2 font-medium">Contact</p>
          {c.email || c.phone || c.instagram ? (
            <ul className="space-y-1 text-ivory/80">
              {c.email && <li>{c.email}</li>}
              {c.phone && <li>{c.phone}</li>}
              {c.instagram && <li>{c.instagram}</li>}
            </ul>
          ) : (
            <p className="text-ivory/80">
              <Link href="/contact" className="underline">
                Contact details
              </Link>
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
