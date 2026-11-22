/**
 * Site-wide placeholders. Every value here is an OPEN DECISION from the spec
 * (section 16) and must be confirmed by the client — do not invent real ones.
 */
export const siteConfig = {
  /** Final brand name is TBC. */
  name: "[Brand Name]",
  tagline: "Handcrafted phone cases",
  /** Hero copy is "possible copy — client must approve" per spec 2.5. */
  hero: {
    heading: "Little details. A little more you.",
    support:
      "Handcrafted phone cases made to hold a little piece of your personality.",
    cta: "Explore the collection",
  },
  brandStory:
    "Made with care, layered with little details, and designed to make your everyday essentials feel a little more personal.",
  /** null → not shown. Client must supply real contact details. */
  contact: {
    email: null as string | null,
    phone: null as string | null,
    whatsapp: null as string | null,
    instagram: null as string | null,
  },
  /** Shipping fee in paise. Client rules TBC — default free until confirmed. */
  shipping: { flatFee: 0, freeThreshold: null as number | null },
  /** COD rules TBC (fee, limits, PIN restrictions). */
  cod: { enabled: true, fee: 0, maxOrderValue: null as number | null },
};

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
