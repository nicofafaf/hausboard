import { NextResponse, type NextRequest } from "next/server";
import type { FamilyViewer, Viewer } from "@/lib/access";
import { getTvPageViewer, getViewer } from "@/lib/auth";
import { publishChange } from "@/lib/events";
import { isChestId } from "@/lib/kisten/staffel";
import { reelForKistenDraw } from "@/lib/kisten/reel";
import { KistenError, drawFromChest, loadKistenOverview } from "@/lib/kisten/store";
import { loadMythicKeyOverview } from "@/lib/mythic/store";
import type { ReelEntry } from "@/lib/wochenpack/stages";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function allowed(viewer: Viewer | null): viewer is FamilyViewer {
  return (
    viewer !== null &&
    viewer.kind === "family" &&
    (viewer.role === "ADMIN" || viewer.role === "FAMILY" || viewer.role === "TV")
  );
}

/** Der TV liest den letzten Zug und die Historie; das Handy kann dasselbe. */
export async function GET() {
  // Handy mit persönlicher Sitzung zuerst, sonst der reine TV-Zugang.
  const viewer = (await getViewer()) ?? (await getTvPageViewer());
  if (!allowed(viewer)) {
    return NextResponse.json({ error: "Dafür fehlt dir die Berechtigung. Melde dich mit einer berechtigten Person an." }, { status: 403, headers: noStore });
  }
  try {
    const overview = await loadKistenOverview();
    let reel: ReelEntry[] | null = null;
    if (overview.latest) {
      reel = await reelForKistenDraw(overview.latest).catch(() => null);
    }
    return NextResponse.json({ ...overview, reel }, { headers: noStore });
  } catch {
    return NextResponse.json(
      { error: "Die Kistenstaffel ist nicht erreichbar. Lade die Seite neu." },
      { status: 500, headers: noStore },
    );
  }
}

export async function POST(request: NextRequest) {
  const viewer = (await getViewer()) ?? (await getTvPageViewer());
  if (!allowed(viewer)) {
    return NextResponse.json({ error: "Dafür fehlt dir die Berechtigung. Melde dich mit einer berechtigten Person an." }, { status: 403, headers: noStore });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400, headers: noStore });
  }
  const raw =
    typeof body === "object" && body !== null && "chestId" in body
      ? (body as { chestId: unknown }).chestId
      : null;
  if (!isChestId(raw)) {
    return NextResponse.json({ error: "Die Anfrage ist unbekannt. Lade die Seite neu und versuche es erneut." }, { status: 400, headers: noStore });
  }

  try {
    const result = await drawFromChest({ chestId: raw, personId: viewer.personId });
    publishChange();
    const mythicKeys = await loadMythicKeyOverview().catch(() => undefined);
    const reel = await reelForKistenDraw(result.draw).catch(() => null);
    return NextResponse.json(
      {
        draw: result.draw,
        balance: result.balance,
        freeAlltagUsed: result.freeAlltagUsed,
        mythicKeys,
        reel,
      },
      { headers: noStore },
    );
  } catch (error) {
    if (error instanceof KistenError) {
      const status =
        error.code === "taler" ? 402 : error.code === "chest" ? 400 : error.code === "key" ? 409 : 409;
      return NextResponse.json({ error: error.message, code: error.code }, { status, headers: noStore });
    }
    return NextResponse.json(
      { error: "Der Zug wurde nicht gespeichert. Versuche es erneut." },
      { status: 500, headers: noStore },
    );
  }
}
