"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatPaise } from "@/lib/money";

type Props = {
  orderNumber: string;
  token: string;
  amountPaise: number;
  upiId: string;
  businessName: string;
  uri: string;
  qrDataUrl: string;
  ownerQrUrl: string | null;
  instructions: string | null;
  /** True when a reference was previously rejected, so the form is shown again. */
  resubmit: boolean;
};

/** Collects the UTR (+ optional screenshot). Submitting does NOT mark the order paid. */
export function UpiPaymentPanel(p: Props) {
  const router = useRouter();
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!/^[A-Za-z0-9]{8,30}$/.test(reference.trim())) {
      setError("Enter the 12-digit UTR / reference number from your UPI app.");
      return;
    }
    if (file && file.size > 5 * 1024 * 1024) {
      setError("The screenshot must be 5 MB or smaller.");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("orderNumber", p.orderNumber);
      fd.set("token", p.token);
      fd.set("reference", reference.trim());
      if (file) fd.set("screenshot", file);
      const res = await fetch("/api/payments/upi/submit", { method: "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (!data?.ok) {
        setError(data?.message ?? "We couldn't submit your payment details. Please try again.");
        setBusy(false);
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    }
    setBusy(false);
  }

  if (done) {
    return (
      <p role="status" className="mt-6 border border-line bg-cream p-4 text-sm">
        Payment submitted successfully. Your payment will be verified shortly.
      </p>
    );
  }

  return (
    <section className="mt-8 border border-line p-5" aria-labelledby="upi-h">
      <h2 id="upi-h" className="text-2xl">{p.resubmit ? "Submit a corrected reference" : "Pay by UPI"}</h2>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        <li>Scan the QR code or pay to the UPI ID below. Pay exactly <strong>{formatPaise(p.amountPaise)}</strong>.</li>
        <li>Copy the UTR / reference number from your UPI app.</li>
        <li>Enter it below. We confirm it manually against our bank credit.</li>
      </ol>

      <div className="mt-5 flex flex-col items-center gap-4 sm:flex-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.qrDataUrl} alt={`UPI QR code for ${formatPaise(p.amountPaise)}`} width={200} height={200} className="border border-line" />
        <div className="text-sm">
          <p><strong>UPI ID:</strong> <span className="select-all">{p.upiId}</span></p>
          <p><strong>Name:</strong> {p.businessName}</p>
          <p><strong>Amount:</strong> {formatPaise(p.amountPaise)}</p>
          <p><strong>Note:</strong> {p.orderNumber}</p>
          <a href={p.uri} className="btn btn-outline mt-3 inline-block sm:hidden">Open in UPI app</a>
        </div>
      </div>

      {p.ownerQrUrl && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer">Show our shop QR instead</summary>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.ownerQrUrl} alt="Shop UPI QR code" width={200} height={200} className="mt-2 border border-line" />
          <p className="mt-1 text-xs">This QR may not include the amount. Enter {formatPaise(p.amountPaise)} yourself.</p>
        </details>
      )}
      {p.instructions && <p className="mt-4 whitespace-pre-line text-sm">{p.instructions}</p>}

      <form onSubmit={submit} noValidate className="mt-6 space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm">UTR / transaction reference</span>
          <input className="field" value={reference} onChange={(e) => setReference(e.target.value)}
            autoComplete="off" autoCapitalize="characters" inputMode="text" maxLength={40} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm">Payment screenshot (optional)</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" className="btn" disabled={busy}>{busy ? "Submitting…" : "Submit payment details"}</button>
      </form>
    </section>
  );
}
