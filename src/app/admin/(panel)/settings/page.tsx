import { requireAdmin } from "@/lib/admin/auth";
import { formatPaise } from "@/lib/money";
import { siteConfig } from "@/lib/site";
import { mockPaymentsEnabled, razorpayConfigured } from "@/lib/razorpay/client";

const yn = (b: boolean) => (b ? "Configured" : "Missing");

export default async function Settings() {
  await requireAdmin();
  const rows: [string, string][] = [
    ["Razorpay keys", yn(razorpayConfigured())],
    ["Razorpay webhook secret", yn(Boolean(process.env.RAZORPAY_WEBHOOK_SECRET))],
    ["Mock payments (dev only)", mockPaymentsEnabled() ? "ON — not real payments" : "Off"],
    ["Cron secret", yn(Boolean(process.env.CRON_SECRET))],
    ["Shipping fee", formatPaise(siteConfig.shipping.flatFee)],
    ["Free shipping above", siteConfig.shipping.freeThreshold == null ? "Not set" : formatPaise(siteConfig.shipping.freeThreshold)],
    ["COD", siteConfig.cod.enabled ? `On (fee ${formatPaise(siteConfig.cod.fee)})` : "Off"],
  ];
  return (
    <>
      <h1 className="text-4xl">Settings</h1>
      <dl className="mt-6 max-w-lg divide-y divide-line border-y border-line text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between py-2"><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="mt-4 text-xs">Shipping and COD rules live in <code>src/lib/site.ts</code> until the client confirms them. Secrets are never displayed.</p>
    </>
  );
}
