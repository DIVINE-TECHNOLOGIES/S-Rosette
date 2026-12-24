import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL as L } from "@/lib/legal-config";

export const metadata: Metadata = {
  title: "FAQ",
  description: `Answers about ordering, payment, shipping, returns and care for ${L.brand} handcrafted phone cases.`,
  alternates: { canonical: "/faq" },
};
export const revalidate = 300;

// Edit the answers (especially the [bracketed] days/amounts) to match what the shop really does.
const FAQ: { section: string; items: { q: string; a: string }[] }[] = [
  {
    section: "Our cases",
    items: [
      { q: "Are the cases really handmade?", a: "Yes. Every case is decorated by hand in small batches, so no two are exactly alike. Tiny differences in placement and finish are part of the charm, not defects." },
      { q: "What are they made of?", a: "Each case has a protective base made for your phone model, finished with our handcrafted design and sealed for everyday use. Details of the materials are on each product page." },
      { q: "Will my case match the photo exactly?", a: "It will look just like it, but being handmade it can differ slightly. Screen brightness can also change how colours look." },
      { q: "Can I get a custom design?", a: `Sometimes! Message us at ${L.email} with your idea and phone model and we will tell you if we can make it, how long it takes and the price.` },
    ],
  },
  {
    section: "Choosing and ordering",
    items: [
      { q: "How do I find my phone model?", a: "Go to Settings → About phone and look for the model name. Please choose it carefully, because the case is made to fit that exact model." },
      { q: "My phone isn't listed. What should I do?", a: `Write to us at ${L.email} with your phone model. We may be able to add it.` },
      { q: "A colour or model is sold out. Will it come back?", a: "We make small batches, so popular items can sell out. Message us and we will tell you if a restock is planned." },
      { q: "Can I change or cancel my order?", a: "Yes, before it ships. Contact us as soon as possible with your order number. Once it has shipped it can no longer be cancelled." },
    ],
  },
  {
    section: "Payment",
    items: [
      { q: "How can I pay?", a: "You can pay by UPI or choose Cash on Delivery (COD) where it is available for your PIN code." },
      { q: "How does UPI payment work?", a: "At checkout you will see our UPI details. Pay the exact amount, enter the transaction reference, and we confirm your order once we verify the payment." },
      { q: "Is Cash on Delivery available?", a: "In most places in India. Please keep the exact amount ready for the delivery person. COD may not be available for some PIN codes or very large orders." },
      { q: "Is my payment information safe?", a: "We never ask for or store your card number, UPI PIN, CVV or OTP. Never share these with anyone, even if they say they are from us." },
    ],
  },
  {
    section: "Shipping and delivery",
    items: [
      { q: "How long will it take?", a: "Because each case is handmade, allow [2–4] working days to prepare your order, then [3–7] working days for delivery depending on your city." },
      { q: "How much is shipping?", a: "Delivery charges, if any, are shown at checkout before you confirm. [Free shipping above ₹___.]" },
      { q: "Do you deliver all over India?", a: "Yes, to most PIN codes. We do not ship outside India right now." },
      { q: "How do I track my order?", a: "When your parcel ships we send you the courier name and tracking details by message or email." },
      { q: "I entered the wrong address. What now?", a: "Contact us immediately with your order number. If the parcel has not shipped we can correct it." },
    ],
  },
  {
    section: "Returns and refunds",
    items: [
      { q: "What if my case arrives damaged or is the wrong one?", a: "We are sorry! Message us within [48 hours] of delivery with your order number and clear photos or an unboxing video, and we will replace it or refund you." },
      { q: "Can I return a case because I changed my mind?", a: "Because every case is made by hand for a specific phone, we generally can't accept returns for change of mind or wrong model chosen. Please see our Returns & Refunds page for exact terms." },
      { q: "How long do refunds take?", a: "Once a refund is approved, it is sent to your original payment method within [5–7] working days." },
    ],
  },
  {
    section: "Care",
    items: [
      { q: "How do I take care of my case?", a: "Wipe gently with a soft, slightly damp cloth. Avoid harsh cleaners, alcohol wipes, and leaving it in hot cars or direct sun for long. Handle it with care, since handmade details are delicate." },
      { q: "Will the design wear off?", a: "With normal use it stays beautiful, but like any phone case it may show wear over time, especially with keys or sharp objects in the same pocket." },
    ],
  },
  {
    section: "Contact",
    items: [
      { q: "How can I reach you?", a: `Email ${L.email} or call/WhatsApp ${L.phone}. We usually reply within [1 working day]. You can also message us on Instagram.` },
    ],
  },
];

export default function FAQPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.flatMap((s) => s.items).map((i) => ({
      "@type": "Question",
      name: i.q,
      acceptedAnswer: { "@type": "Answer", text: i.a },
    })),
  };
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 leading-relaxed">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="text-4xl">Frequently asked questions</h1>
      <p className="mt-3">Can’t find your answer? Write to us at <a className="underline" href={`mailto:${L.email}`}>{L.email}</a>.</p>
      {FAQ.map((s) => (
        <section key={s.section} className="mt-10">
          <h2 className="mb-3 text-2xl">{s.section}</h2>
          <div className="divide-y divide-[var(--line,#0002)] border-y border-[var(--line,#0002)]">
            {s.items.map((i) => (
              <details key={i.q} className="group py-3">
                <summary className="cursor-pointer list-none font-medium marker:content-none">
                  <span className="mr-2 inline-block transition-transform group-open:rotate-90" aria-hidden>›</span>{i.q}
                </summary>
                <p className="mt-2 pl-5">{i.a}</p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <p className="mt-10 text-sm">
        See also: <Link className="underline" href="/shipping-policy">Shipping Policy</Link> · <Link className="underline" href="/returns-refunds">Returns &amp; Refunds</Link> · <Link className="underline" href="/terms">Terms</Link> · <Link className="underline" href="/privacy-policy">Privacy</Link>
      </p>
    </article>
  );
}