import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { normalizeConnectCode } from "@/lib/connect/code";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fernbedienung · HausBoard" };

/** Alte Adresse: Koppeln am Handy läuft jetzt über /fernbedienung. */
export default async function KoppelnPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const code = normalizeConnectCode(params.code ?? "");
  redirect(code ? `/fernbedienung?code=${code}` : "/fernbedienung");
}
