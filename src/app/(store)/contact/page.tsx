import type { Metadata } from "next";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  const c = siteConfig.contact;
  const has = c.email || c.phone || c.whatsapp || c.instagram;
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-4xl">Contact</h1>
      {has ? (
        <ul className="mt-6 space-y-2">
          {c.email && <li>Email: {c.email}</li>}
          {c.phone && <li>Phone: {c.phone}</li>}
          {c.whatsapp && <li>WhatsApp: {c.whatsapp}</li>}
          {c.instagram && <li>Instagram: {c.instagram}</li>}
        </ul>
      ) : (
        <p className="mt-6 border border-dashed border-line bg-cream p-4 text-sm">
          Contact details (email, phone / WhatsApp, social links) will be added once supplied by the store owner.
        </p>
      )}
    </div>
  );
}
