"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/cart/CartProvider";
import { siteConfig } from "@/lib/site";

const NAV = [
  { href: "/shop", label: "Shop all" },
  { href: "/shop?sort=newest", label: "New arrivals" },
  { href: "/about", label: "Our story" },
  { href: "/contact", label: "Contact" },
];

const icon = "h-6 w-6";
const SearchIcon = () => (
  <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
);
const BagIcon = () => (
  <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M6 8h12l1 12H5L6 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
);

export function Header({ logo = null }: { logo?: string | null }) {
  const { count, ready } = useCart();
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b-2 border-dashed border-line bg-ivory/95 backdrop-blur">
      <div className="mx-auto flex h-[70px] max-w-[1400px] items-center justify-between gap-4 px-4 md:px-6">
        <div className="flex items-center gap-3">
          <button type="button" className="md:hidden" aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu} aria-controls="mobile-nav" onClick={() => setMenu((o) => !o)}>
            <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              {menu ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
          <Link href="/" aria-label={siteConfig.name} className="font-display text-[28px] font-bold leading-none tracking-wide text-cocoa">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={siteConfig.name} className="h-14 w-auto md:h-16" />
            ) : (
              <>{siteConfig.name}<span aria-hidden="true" className="hand ml-1 text-xl">✿</span></>
            )}
          </Link>
        </div>

        <nav aria-label="Main" className="hidden gap-9 md:flex">
          {NAV.map((n) => {
            const active = n.href === "/shop" ? pathname === "/shop" : pathname === n.href.split("?")[0] && n.href.indexOf("?") < 0;
            return (
              <Link key={n.href} href={n.href}
                className={`font-display text-[16px] font-semibold ${active ? "text-accent" : "text-cocoa hover:text-accent"}`}>
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-5">
          <button type="button" aria-label="Search" aria-expanded={search} onClick={() => setSearch((s) => !s)}><SearchIcon /></button>
          <Link href="/cart" className="relative" aria-label={`Cart, ${ready ? count : 0} items`}>
            <BagIcon />
            {ready && count > 0 && (
              <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">{count}</span>
            )}
          </Link>
        </div>
      </div>

      {search && (
        <form action="/shop" role="search" className="border-t border-line bg-ivory px-4 py-3 md:px-6">
          <input name="q" type="search" autoFocus placeholder="Search cases, collections…" aria-label="Search the shop"
            className="mx-auto block w-full max-w-2xl border-b border-cocoa py-2 text-lg outline-none" />
        </form>
      )}

      {menu && (
        <nav id="mobile-nav" aria-label="Mobile" className="border-t border-line bg-ivory px-4 py-3 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setMenu(false)} className="font-display block py-2 text-xl font-semibold">{n.label}</Link>
          ))}
        </nav>
      )}
    </header>
  );
}
