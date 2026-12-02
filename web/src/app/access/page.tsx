import type { Metadata } from "next";
import { AccessPage } from "@/features/AccessPage";

export const metadata: Metadata = { title: "Access · AWS Context Demo" };

export default function Page() {
  return <AccessPage />;
}
