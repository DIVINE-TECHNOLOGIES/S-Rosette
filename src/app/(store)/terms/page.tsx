import type { Metadata } from "next";
import Link from "next/link";
import { LEGAL as L } from "@/lib/legal-config";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: `The terms for shopping with ${L.brand}.`,
  alternates: { canonical: "/terms" },
};
export const revalidate = 300;

const h2 = "mt-10 mb-3 text-2xl";
const ul = "my-3 list-disc space-y-1 pl-6";

export default function Terms() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 leading-relaxed">
      <h1 className="text-4xl">Terms &amp; Conditions</h1>
      <p className="mt-2 text-sm">Last updated: {L.lastUpdated}</p>

      <p className="mt-6">
        Welcome to {L.brand}. This website is operated by {L.legalName}, {L.address}{L.gstin ? ` (GSTIN ${L.gstin})` : ""}.
        By browsing the site or placing an order you agree to these terms, our{" "}
        <Link className="underline" href="/privacy-policy">Privacy Policy</Link>,{" "}
        <Link className="underline" href="/shipping-policy">Shipping Policy</Link> and{" "}
        <Link className="underline" href="/returns-refunds">Returns &amp; Refunds</Link> policy. If you do not agree, please do not use the site.
      </p>

      <h2 className={h2}>1. Who can order</h2>
      <p>You must be 18 or older, or order with a parent or guardian’s permission, and be able to enter into a binding contract under Indian law. We deliver only within India unless the site says otherwise.</p>

      <h2 className={h2}>2. Our products</h2>
      <ul className={ul}>
        <li>Every case is handcrafted. Small differences in placement, texture, colour and finish are normal and are part of what makes each piece unique; they are not defects.</li>
        <li>Photos and videos are as accurate as we can make them, but screen settings and lighting can change how colours look.</li>
        <li>Please choose the correct phone model. Cases are made for the model you select, and we are not responsible for an order placed for the wrong model.</li>
        <li>Phone cases protect against everyday knocks, but cannot guarantee protection from every drop or damage.</li>
      </ul>

      <h2 className={h2}>3. Prices and availability</h2>
      <ul className={ul}>
        <li>All prices are in Indian Rupees (₹) and shown inclusive of applicable taxes unless stated. Delivery charges, if any, are shown at checkout before you confirm.</li>
        <li>Stock is limited because items are made in small batches. If an item turns out to be unavailable or a price was shown wrongly, we may cancel that part of the order and refund anything you have paid in full.</li>
        <li>We may change prices and products at any time; this does not affect orders already confirmed.</li>
      </ul>

      <h2 className={h2}>4. Placing an order and payment</h2>
      <ul className={ul}>
        <li>Placing an order is an offer to buy. An order is confirmed when we confirm it to you (for UPI, after we verify your payment; for COD, after we accept the order). We may decline an order, for example for suspected fraud, an incomplete address or an unserviceable PIN code.</li>
        <li><strong>UPI:</strong> pay the exact amount shown and enter the correct transaction reference. Orders are processed after we verify the payment. If payment cannot be verified we will contact you before cancelling.</li>
        <li><strong>Cash on Delivery:</strong> available only where shown at checkout. Please keep the exact amount ready. Repeated refusal of COD parcels may lead us to restrict COD for that phone number or address.</li>
        <li>We never ask for your card details, PIN, CVV or OTP. Do not share these with anyone claiming to be us.</li>
      </ul>

      <h2 className={h2}>5. Shipping and delivery</h2>
      <p>Delivery times are estimates, and handmade items may need a few days to prepare. Please read our <Link className="underline" href="/shipping-policy">Shipping Policy</Link>. Risk in the goods passes to you on delivery. Please give a complete, correct address and a reachable phone number; delays or extra costs caused by a wrong address are not our responsibility.</p>

      <h2 className={h2}>6. Cancellations, returns and refunds</h2>
      <p>
        You can cancel an order before it is shipped by contacting us. Because each case is made by hand, our{" "}
        <Link className="underline" href="/returns-refunds">Returns &amp; Refunds</Link> policy explains exactly when we accept
        returns, replacements and refunds (for example, damaged, defective or wrong items reported promptly with photos). Nothing in these terms limits your rights under the Consumer Protection Act, 2019.
      </p>

      <h2 className={h2}>7. Using the website</h2>
      <p>You agree not to: misuse the site or try to break or bypass its security; use bots or scrapers; place fake or fraudulent orders; submit unlawful, abusive or misleading reviews or messages; or use the site for anything illegal.</p>

      <h2 className={h2}>8. Our content and designs</h2>
      <p>
        All designs, photos, videos, text, logos and artwork on this site belong to {L.brand} or its licensors and are protected by
        Indian copyright and trademark law. You may view and share links to the site, but you may not copy, reproduce, sell or use our designs
        or images commercially without our written permission. If you submit a review or photo, you allow us to display it on the site and our social pages.
      </p>

      <h2 className={h2}>9. Limit of liability</h2>
      <p>
        We try to keep the site accurate and available, but it is provided “as is” and may occasionally be down or contain errors. To the
        extent the law allows, our total liability for any claim relating to an order is limited to the amount you paid for that order, and we
        are not liable for indirect or consequential loss. Nothing here excludes liability that cannot be excluded by law, including for
        defective goods under consumer law.
      </p>

      <h2 className={h2}>10. Events outside our control</h2>
      <p>We are not responsible for delay or failure caused by events beyond our reasonable control, such as natural disasters, strikes, courier or network disruptions, government orders or payment-system outages.</p>

      <h2 className={h2}>11. Governing law and disputes</h2>
      <p>
        These terms are governed by the laws of India. Please contact us first so we can try to fix the problem; most issues are solved quickly.
        If it cannot be resolved, the courts at {L.jurisdictionCity} will have jurisdiction, without affecting any right you have to approach a consumer
        commission or the National Consumer Helpline (1915 / consumerhelpline.gov.in).
      </p>

      <h2 className={h2}>12. Complaints and contact</h2>
      <p>
        Grievance Officer: {L.grievanceOfficer}<br />
        Email: <a className="underline" href={`mailto:${L.email}`}>{L.email}</a> · Phone: {L.phone}<br />
        {L.legalName}, {L.address}
      </p>
      <p className="mt-2">We acknowledge complaints within 48 hours and aim to resolve them within one month.</p>

      <h2 className={h2}>13. Changes to these terms</h2>
      <p>We may update these terms from time to time. The version on this page on the day you place your order is the one that applies to that order.</p>
    </article>
  );
}