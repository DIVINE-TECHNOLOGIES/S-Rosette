import type { Metadata } from "next";
import { PendingContent } from "@/components/layout/PendingContent";

export const metadata: Metadata = { title: "FAQ" };

export default function Page() {
  return (
    <PendingContent
      title="FAQ"
      needs={[
    "Approved questions and answers",
      ]}
    />
  );
}
