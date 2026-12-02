import type { Metadata } from "next";
import { CuratePage } from "@/features/CuratePage";

export const metadata: Metadata = { title: "Curate · AWS Context Demo" };

export default function Page() {
  return <CuratePage />;
}
