import { Flash } from "@/components/admin/Flash";
import { requireAdmin } from "@/lib/admin/auth";
import { storagePublicUrl } from "@/lib/supabase/config";
import { saveSiteContentAction } from "../../actions";

export default async function ContentAdmin({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  const { data: c } = await supabase.from("site_content").select("*").maybeSingle();
  const hero = c?.hero_image_path ? storagePublicUrl(c.hero_image_path) : null;
  const t = (name: string, label: string, val: string | null | undefined, max: number, ph = "") => (
    <label className="block"><span className="mb-1 block text-sm">{label}</span>
      <input name={name} defaultValue={val ?? ""} maxLength={max} placeholder={ph} className="field" /></label>
  );
  return (
    <>
      <h1 className="text-4xl">Site content</h1>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>
      <p className="text-sm">Change the words and banner on your website. Leave a box empty to use the default text. Changes go live as soon as you save.</p>
      <form action={saveSiteContentAction} className="mt-6 max-w-2xl space-y-8">
        <section className="space-y-4">
          <h2 className="text-2xl">Announcement bar</h2>
          {t("announcementText", "Message shown at the top of every page", c?.announcement_text, 160, "e.g. Free gift with every order this week")}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="announcementEnabled" defaultChecked={c?.announcement_enabled ?? false} /> Show the announcement bar</label>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl">Homepage</h2>
          {t("heroHeading", "Main heading", c?.hero_heading, 120)}
          <label className="block"><span className="mb-1 block text-sm">Sub-text under the heading</span>
            <textarea name="heroSupport" rows={2} maxLength={300} defaultValue={c?.hero_support ?? ""} className="field" /></label>
          {t("heroCta", "Button text", c?.hero_cta, 40)}
          <div>
            <span className="mb-1 block text-sm">Banner image (wide, shown at the top of the homepage)</span>
            {hero && (<>{/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={hero} alt="Current banner" className="mb-2 max-h-40 border border-line" />
              <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" name="removeHeroImage" /> Remove current banner</label></>)}
            <input type="file" name="heroImage" accept="image/png,image/jpeg,image/webp" />
            <p className="mt-1 text-xs">JPEG, PNG or WebP, up to 5 MB. About 1600 × 500 pixels works well.</p>
          </div>
          <label className="block"><span className="mb-1 block text-sm">Short brand line (homepage &quot;Made with care&quot; section)</span>
            <textarea name="brandStory" rows={3} maxLength={600} defaultValue={c?.brand_story ?? ""} className="field" /></label>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl">Our story page</h2>
          <label className="block"><span className="mb-1 block text-sm">Full story (blank lines make new paragraphs)</span>
            <textarea name="aboutText" rows={8} maxLength={4000} defaultValue={c?.about_text ?? ""} className="field" /></label>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl">Contact details</h2>
          {t("contactEmail", "Email", c?.contact_email, 254)}
          {t("contactPhone", "Phone", c?.contact_phone, 30)}
          {t("contactWhatsapp", "WhatsApp number", c?.contact_whatsapp, 30)}
          {t("contactInstagram", "Instagram handle", c?.contact_instagram, 100, "@srosette")}
        </section>

        <button className="btn" type="submit">Save website content</button>
      </form>
    </>
  );
}
