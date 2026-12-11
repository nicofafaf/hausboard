import { requireAdmin } from "@/lib/auth";
import { latestBackup, readBackupFile } from "@/lib/backup/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Letzte Sicherung als Datei. Nur Admins, nie ein Pfad von außen. */
export async function GET(): Promise<Response> {
  await requireAdmin();
  const latest = await latestBackup();
  if (!latest) return new Response("Noch keine Sicherung.", { status: 404 });

  const file = await readBackupFile(latest.name);
  if (!file) return new Response("Sicherung nicht lesbar.", { status: 404 });

  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${latest.name}"`,
      "Content-Length": String(file.byteLength),
      "Cache-Control": "no-store",
    },
  });
}
