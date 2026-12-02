import type { Metadata } from "next";
import { TracePage } from "@/features/TracePage";

export const metadata: Metadata = { title: "Trace · AWS Context Demo" };

export default function Page() {
  return <TracePage />;
}
