import type { Metadata } from "next";
import { redirect } from "next/navigation";
import VerbindenPhone from "@/components/connect/VerbindenPhone";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { normalizeConnectCode } from "@/lib/connect/code";

// Nie aus dem Next- oder Browser-Cache: eine alte Einrichtungsseite darf
// nicht wieder auftauchen.
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export const metadata: Metadata = { title: "Verbinden · HausBoard" };

/**
 * Der eine Verbinden-Bereich am Handy: von überall erreichbar, nur ein großes
 * Codefeld. Der Code vom TV bestimmt Ziel und Rolle. QR-Codes führen mit
 * ?code=… hierher. Ohne Anmeldung erscheint zuerst die Anmeldung.
 */
export default async function VerbindenPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; getrennt?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") redirect("/tv");

  const initialCode = normalizeConnectCode(params.code ?? "");
  const disconnected = params.getrennt === "1";

  return (
    <VerbindenPhone
      initialCode={initialCode}
      auto={initialCode.length === 4 && !disconnected}
      disconnected={disconnected}
    />
  );
}
