import type { Metadata } from "next";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import Demo from "./Demo";

export const metadata: Metadata = { title: "Live demo" };

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ wholesaler?: string | string[] }> }) {
  const { wholesaler } = await searchParams;
  return (
    <>
      <SiteHeader />
      <Demo initial={typeof wholesaler === "string" ? wholesaler : undefined} />
      <SiteFooter />
    </>
  );
}
