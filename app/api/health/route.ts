import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Lebenszeichen für Docker, Caddy und den Installer.
 * 200 nur, wenn auch die Datenbank antwortet – sonst 503.
 */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };

  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json(
      { status: "ok", app: "ok", db: "ok", at: new Date().toISOString() },
      { headers },
    );
  } catch {
    return Response.json(
      { status: "fehler", app: "ok", db: "nicht erreichbar", at: new Date().toISOString() },
      { status: 503, headers },
    );
  }
}
