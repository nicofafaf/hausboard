import type { Metadata } from "next";
import { redirect } from "next/navigation";
import TvGate from "@/components/tv/TvGate";
import Welcome from "@/components/ui/Welcome";
import { getTvPageViewer } from "@/lib/auth";
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Koppeln · TV · HausBoard" };

/**
 * Koppeln am TV: dieselbe ruhige Ansicht mit QR-Code und Code wie auf /tv.
 * Hier zeigt der TV auch dann einen frischen Code, wenn schon ein Handy
 * gekoppelt ist – so kann ein zweites Handy dazukommen.
 */
export default async function TvKoppelnPage({
  searchParams,
}: {
  searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv />;
  if (viewer.role !== "TV") redirect("/tv");
  // W11 P1: Prüfauslöser für den Zustand mit Code (gleiche Ansicht, nur markiert).
  const testCode = testDialogAus((searchParams ? await searchParams : undefined)?.test_dialog, ["koppeln-code"]);
  return <TvGate allowPaired testCode={testCode === "koppeln-code"} />;
}
