import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL as L } from "@/lib/legal-config";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${L.brand} collects, uses and protects your personal information.`,
  alternates: { canonical: "/privacy-policy" },
};
export const revalidate = 300;

const h2 = "mt-10 mb-3 text-2xl";
const ul = "my-3 list-disc space-y-1 pl-6";

export default function PrivacyPolicy() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 leading-relaxed">
      <h1 className="text-4xl">Privacy Policy</h1>
      <p className="mt-2 text-sm">Last updated: {L.lastUpdated}</p>

      <p className="mt-6">
        {L.brand} (“we”, “us”, “our”) is a small handcrafted phone-case studio run by {L.legalName}, based in India.
        This policy explains what personal information we collect when you use our website, why we collect it, who we
        share it with, and the choices you have. We follow the Digital Personal Data Protection Act, 2023, the
        Information Technology Act, 2000 and the rules made under them. By using the website or placing an order you
        agree to this policy.
      </p>

      <h2 className={h2}>1. What we collect</h2>
      <ul className={ul}>
        <li><strong>Order details:</strong> your name, phone number, email address, delivery address, city, state and PIN code, the items you order and any note you add.</li>
        <li><strong>Payment information:</strong> for UPI orders, the UPI transaction reference you give us so we can confirm your payment. For Cash on Delivery, only that you chose COD. We never ask for or store card numbers, CVV, UPI PIN, OTPs or bank passwords.</li>
        <li><strong>Messages and reviews:</strong> anything you send us through email, social media or the contact form, and reviews you choose to submit.</li>
        <li><strong>Technical data:</strong> basic information your browser sends automatically (IP address, device and browser type, pages visited) and security logs. We use it only to keep the site running and safe.</li>
        <li><strong>Cart data:</strong> your cart is kept in your browser on your own device so it is still there if you come back.</li>
      </ul>

      <h2 className={h2}>2. Why we use it</h2>
      <ul className={ul}>
        <li>To accept, confirm, make, pack, ship and deliver your order, and to confirm payments.</li>
        <li>To contact you about your order, returns, refunds or a problem with delivery.</li>
        <li>To answer your questions and handle complaints.</li>
        <li>To keep accounts and tax records as the law requires, and to prevent fraud and misuse.</li>
        <li>To improve the website. We do not run personalised advertising and we do not sell your data.</li>
      </ul>
      <p>We process your data because you gave it to us for an order or enquiry (your consent), because it is needed to fulfil the order, and to meet legal obligations.</p>

      <h2 className={h2}>3. Who we share it with</h2>
      <p>Only with people who need it to serve you, and only what they need:</p>
      <ul className={ul}>
        <li><strong>Courier and delivery partners:</strong> name, phone number and address, to deliver your parcel.</li>
        <li><strong>Technology providers:</strong> our website host (Netlify) and database/storage provider (Supabase) store and process data on our behalf. Their servers may be outside India; they are bound by their own security and data-protection commitments.</li>
        <li><strong>Payment providers and banks:</strong> if you pay online through a payment provider, it handles your payment details under its own privacy policy.</li>
        <li><strong>Authorities:</strong> if required by law, court order or a lawful government request.</li>
      </ul>
      <p>If the business is ever sold or transferred, your information may move to the new owner on the same terms as this policy.</p>

      <h2 className={h2}>4. Cookies and similar technologies</h2>
      <p>
        We use only what the site needs to work: your cart in browser storage and a secure session cookie for our
        staff to sign in to the admin area. We do not use advertising or cross-site tracking cookies. If we add analytics
        later we will update this policy. You can clear cookies and site data any time in your browser settings.
      </p>

      <h2 className={h2}>5. How long we keep it</h2>
      <ul className={ul}>
        <li>Order and invoice records: as long as tax and accounting law requires (generally up to 8 years).</li>
        <li>Messages and enquiries: up to 2 years after we last spoke, unless needed for a dispute.</li>
        <li>Anything else: only as long as it is needed for the reason it was collected, then deleted or anonymised.</li>
      </ul>

      <h2 className={h2}>6. How we protect it</h2>
      <p>
        The site runs over HTTPS, access to customer data is limited to the owner and authorised staff behind
        a login, and our providers use encryption and access controls. No system is perfectly secure, so we cannot
        guarantee absolute security, but if a breach affects your data we will notify you and the authorities as the law requires.
      </p>

      <h2 className={h2}>7. Your rights</h2>
      <p>You can, at any time, write to us to:</p>
      <ul className={ul}>
        <li>ask what personal data we hold about you and how it is used;</li>
        <li>correct or update data that is wrong or incomplete;</li>
        <li>ask us to delete your data (we will, except records we must keep by law);</li>
        <li>withdraw consent for anything that depends on your consent;</li>
        <li>nominate someone to exercise these rights for you if you die or become unable to; and</li>
        <li>make a complaint (see section 10).</li>
      </ul>
      <p>We will respond within a reasonable time, and in any case within the time limits in applicable law.</p>

      <h2 className={h2}>8. Children</h2>
      <p>
        Our shop is meant for adults. If you are under 18, please order only with a parent or guardian who agrees to this
        policy. We do not knowingly collect a child’s data without a parent or guardian’s consent; if you believe we have, tell
        us and we will delete it.
      </p>

      <h2 className={h2}>9. Links to other sites</h2>
      <p>Our footer links to our social media pages. Those platforms have their own privacy policies and we are not responsible for them.</p>

      <h2 className={h2}>10. Contact and grievance officer</h2>
      <p>For any privacy request or complaint, contact our Grievance Officer:</p>
      <p className="mt-2">
        {L.grievanceOfficer}<br />
        {L.legalName}, {L.address}<br />
        Email: <a className="underline" href={`mailto:${L.email}`}>{L.email}</a> · Phone: {L.phone}
      </p>
      <p className="mt-2">We acknowledge complaints within 48 hours and aim to resolve them within one month.</p>

      <h2 className={h2}>11. Changes to this policy</h2>
      <p>We may update this policy when our practices or the law change. The “last updated” date above will change, and for important changes we will tell you on the website.</p>

      <p className="mt-10 text-sm">See also our <Link className="underline" href="/terms">Terms &amp; Conditions</Link>, <Link className="underline" href="/shipping-policy">Shipping Policy</Link> and <Link className="underline" href="/returns-refunds">Returns &amp; Refunds</Link>.</p>
    </article>
  );
}