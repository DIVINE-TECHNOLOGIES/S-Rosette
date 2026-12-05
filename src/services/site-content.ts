import "server-only";
import { createServiceClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, storagePublicUrl } from "@/lib/supabase/config";
import { siteConfig } from "@/lib/site";

export type SiteContent = {
  announcement: string | null; // null when switched off or empty
  heroHeading: string;
  heroSupport: string;
  heroCta: string;
  heroImageUrl: string | null;
  brandStory: string;
  aboutText: string | null;
  contact: { email: string | null; phone: string | null; whatsapp: string | null; instagram: string | null };
};

const DEFAULTS: SiteContent = {
  announcement: null,
  heroHeading: siteConfig.hero.heading,
  heroSupport: siteConfig.hero.support,
  heroCta: siteConfig.hero.cta,
  heroImageUrl: null,
  brandStory: siteConfig.brandStory,
  aboutText: null,
  contact: { ...siteConfig.contact },
};

/** Owner-edited values, falling back to the built-in copy for anything left blank. */
export async function getSiteContent(): Promise<SiteContent> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return DEFAULTS;
  const { data, error } = await createServiceClient().from("site_content").select("*").maybeSingle();
  if (error || !data) return DEFAULTS;
  const t = (v: string | null) => (v && v.trim() ? v.trim() : null);
  return {
    announcement: data.announcement_enabled ? t(data.announcement_text) : null,
    heroHeading: t(data.hero_heading) ?? DEFAULTS.heroHeading,
    heroSupport: t(data.hero_support) ?? DEFAULTS.heroSupport,
    heroCta: t(data.hero_cta) ?? DEFAULTS.heroCta,
    heroImageUrl: data.hero_image_path ? storagePublicUrl(data.hero_image_path) : null,
    brandStory: t(data.brand_story) ?? DEFAULTS.brandStory,
    aboutText: t(data.about_text),
    contact: {
      email: t(data.contact_email), phone: t(data.contact_phone),
      whatsapp: t(data.contact_whatsapp), instagram: t(data.contact_instagram),
    },
  };
}
