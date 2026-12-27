import { forbidden, redirect } from "next/navigation";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activity · HausBoard" };

/**
 * Alter Einstieg am Handy: führt direkt zum Verbinden mit dem Code vom TV.
 * Ein alter Direktlink mit ?code=1234 springt ohne Zwischenseite in die Runde.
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
  if (code.length === 4) redirect(`/activity/${code}`);
  redirect("/verbinden");
}
