import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/**
 * Alter Beitritt mit eigenem Codefeld: führt auf den einen Verbinden-Bereich.
 * Alte QR-Codes und Links bleiben gültig und tragen den Code mit.
 */
export default async function JoinByCodePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
  redirect(code ? `/verbinden?code=${code}` : "/verbinden");
}
