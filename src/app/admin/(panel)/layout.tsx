import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { logoutAction } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

const NAV = [
  ["/admin", "Overview"], ["/admin/products", "Products"], ["/admin/orders", "Orders"], ["/admin/payments", "Payments"], ["/admin/content", "Site content"],
  ["/admin/collections", "Collections"], ["/admin/settings", "Settings"],
];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireAdmin();
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-cream">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm">
          <strong className="font-serif text-xl text-cocoa">Admin</strong>
          <nav aria-label="Admin" className="flex flex-wrap gap-4">
            {NAV.map(([h, l]) => <Link key={h} href={h} className="hover:underline">{l}</Link>)}
          </nav>
          <span className="ml-auto text-xs">{user.email}</span>
          <form action={logoutAction}><button className="underline" type="submit">Sign out</button></form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8">{children}</div>
    </div>
  );
}
