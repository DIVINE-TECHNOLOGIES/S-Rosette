import type { Metadata } from "next";
import { PendingContent } from "@/components/layout/PendingContent";

export const metadata: Metadata = { title: "Shipping" };

export default function Page() {
  return (
    <PendingContent
      title="Shipping"
      needs={[
    "Delivery timelines and charges",
    "Free-shipping threshold, if any",
    "Courier / service areas",
      ]}
    />
  );
}
