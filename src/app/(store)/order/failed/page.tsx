import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Payment not completed", robots: { index: false } };

export default async function OrderFailed({
  searchParams,
}: {
  searchParams: Promise<{ o?: string }>;
}) {
  const { o } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="text-4xl">Payment not completed</h1>
      <p className="mt-3">
        Your payment didn&apos;t go through, so you haven&apos;t been charged for this attempt.
        If money left your account, it is normally returned by your bank automatically.
      </p>
      {o && <p className="mt-2 text-sm">Reference: {o.replace(/[^A-Z0-9-]/gi, "")}</p>}
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/checkout" className="btn">Try again</Link>
        <Link href="/contact" className="btn btn-outline">Contact us</Link>
      </div>
    </div>
  );
}
