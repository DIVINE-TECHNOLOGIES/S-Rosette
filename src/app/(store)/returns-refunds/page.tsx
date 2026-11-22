import type { Metadata } from "next";
import { PendingContent } from "@/components/layout/PendingContent";

export const metadata: Metadata = { title: "Returns & refunds" };

export default function Page() {
  return (
    <PendingContent
      title="Returns & refunds"
      needs={[
    "Return, exchange and cancellation rules",
    "Refund process and timelines",
    "Handling of refused COD deliveries",
      ]}
    />
  );
}
