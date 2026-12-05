import { Flash } from "@/components/admin/Flash";
import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";
import { siteConfig } from "@/lib/site";
import { storagePublicUrl } from "@/lib/supabase/config";
import { savePaymentSettingsAction } from "../../actions";

const yn = (b: boolean) => (b ? "Configured" : "Missing");

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const [{ supabase }, sp] = await Promise.all([requireAdmin(), searchParams]);
  const { data: s } = await supabase.from("payment_settings").select("*").maybeSingle();
  const qr = s?.qr_image_path ? storagePublicUrl(s.qr_image_path) : null;
  const rows: [string, string][] = [
    ["Cron secret", yn(Boolean(process.env.CRON_SECRET))],
    ["Shipping fee", formatPaise(siteConfig.shipping.flatFee)],
    ["Free shipping above", siteConfig.shipping.freeThreshold == null ? "Not set" : formatPaise(siteConfig.shipping.freeThreshold)],
    ["COD fee", formatPaise(siteConfig.cod.fee)],
  ];
  return (
    <>
      <h1 className="text-4xl">Settings</h1>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <section className="mt-6 max-w-xl">
        <h2 className="text-2xl">Payment settings</h2>
        <form action={savePaymentSettingsAction}  className="mt-4 space-y-4">
          <label className="block"><span className="mb-1 block text-sm">UPI ID</span>
            <input name="upiId" defaultValue={s?.upi_id ?? ""} placeholder="srosette@okbank" className="field" autoComplete="off" /></label>
          <label className="block"><span className="mb-1 block text-sm">Business name (shown in the customer&apos;s UPI app)</span>
            <input name="businessName" defaultValue={s?.business_name ?? ""} maxLength={100} className="field" /></label>
          <div>
            <span className="mb-1 block text-sm">Your UPI QR image (optional)</span>
            {qr && (<>{/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Current UPI QR" width={140} height={140} className="mb-2 border border-line" />
              <label className="mb-2 flex items-center gap-2 text-sm"><input type="checkbox" name="removeQr" /> Remove current QR</label></>)}
            <input type="file" name="qr" accept="image/png,image/jpeg,image/webp" />
            <p className="mt-1 text-xs">Checkout always shows a QR with the exact amount generated for each order. This one is shown as a backup.</p>
          </div>
          <label className="block"><span className="mb-1 block text-sm">Payment instructions (shown to UPI customers)</span>
            <textarea name="instructions" rows={3} maxLength={1000} defaultValue={s?.instructions ?? ""} className="field" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="upiEnabled" defaultChecked={s?.upi_enabled ?? false} /> Accept UPI payments</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="codEnabled" defaultChecked={s?.cod_enabled ?? true} /> Accept cash on delivery</label>
          <button className="btn" type="submit">Save payment settings</button>
        </form>
      </section>

      <h2 className="mt-10 text-2xl">Store</h2>
      <dl className="mt-3 max-w-lg divide-y divide-line border-y border-line text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="mt-4 text-xs">Shipping rules live in <code>src/lib/site.ts</code>. Secrets are never displayed.</p>
    </>
  );
}
