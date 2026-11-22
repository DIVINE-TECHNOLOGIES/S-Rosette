import type { Metadata } from "next";
import { PendingContent } from "@/components/layout/PendingContent";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Page() {
  return (
    <PendingContent
      title="Privacy policy"
      needs={[
    "Legal business name and address",
    "Approved data-handling and privacy text",
      ]}
    />
  );
}
