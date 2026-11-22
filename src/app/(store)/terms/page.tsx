import type { Metadata } from "next";
import { PendingContent } from "@/components/layout/PendingContent";

export const metadata: Metadata = { title: "Terms & conditions" };

export default function Page() {
  return (
    <PendingContent
      title="Terms & conditions"
      needs={[
    "Legal business information",
    "Approved terms of sale",
      ]}
    />
  );
}
