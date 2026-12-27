import { forbidden, redirect } from "next/navigation";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";

// Nie aus dem Cache: der alte Einstieg führt immer frisch zum Verbinden.
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";
export const metadata = { title: "Verbinden · HausBoard" };

/**
 * Alter Activity-Einstieg am Handy: führt ohne Zwischenseite zum einen
 * Verbinden-Bereich. Ein alter Direktlink mit ?code=1234 trägt den Code mit.
 */
export default async function ActivityHomePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") forbidden();

  const params = await searchParams;
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);
  redirect(code ? `/verbinden?code=${code}` : "/verbinden");
}
