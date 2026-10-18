import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import { aiReady } from "@/lib/import/ai";
import Importer from "./Importer";

export const metadata: Metadata = { title: "Import your catalogue" };
// Each import part is a server action on this page; a few pages of a PDF can take a while.
export const maxDuration = 300;
// Whether the AI is on depends on the server's key, read per request.
export const dynamic = "force-dynamic";

export default async function NewCataloguePage({ searchParams }: { searchParams: Promise<{ sample?: string | string[] }> }) {
  const { sample } = await searchParams;
  return (
    <>
      <SiteHeader />
      <Importer ai={aiReady()} sample={typeof sample === "string" ? sample : undefined} />
    </>
  );
}
