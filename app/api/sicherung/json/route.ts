import { getViewer } from "@/lib/auth";
import { buildBackup } from "@/lib/backup";
import { todayKey } from "@/lib/date";
import { loadBackupData } from "@/lib/backup/export";

export const dynamic = "force-dynamic";

/** Admin-Sicherung: JSON-Download ohne Sitzungen, Codes oder Code-Hashes. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer || viewer.kind !== "family" || viewer.role !== "ADMIN") {
    return new Response("Nur für Admins.", { status: 403 });
  }

  const file = buildBackup(await loadBackupData());
  return new Response(JSON.stringify(file, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="hausboard-sicherung-${todayKey()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
