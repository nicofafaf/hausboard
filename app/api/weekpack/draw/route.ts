import { NextResponse, type NextRequest } from "next/server";
import type { FamilyViewer, Viewer } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { publishChange } from "@/lib/events";
import { reelForCard } from "@/lib/wochenpack/reel";
import { ensureWeekPack, revealWeekPackCard } from "@/lib/wochenpack/store";

export const dynamic = "force-dynamic";

function allowed(viewer: Viewer | null): viewer is FamilyViewer {
  return (
    viewer !== null &&
    viewer.kind === "family" &&
    (viewer.role === "ADMIN" || viewer.role === "FAMILY" || viewer.role === "TV")
  );
}

function currentWeek() {
  const day = todayKey();
  return { weekKey: weekKeyOf(day), startsOn: startOfIsoWeek(day) };
}

async function packFor(viewer: FamilyViewer) {
  const week = currentWeek();
  return ensureWeekPack({ ...week, personId: viewer.personId });
}

const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  const viewer = await getViewer();
  if (!allowed(viewer)) {
    return NextResponse.json({ error: "Nicht erlaubt." }, { status: 403, headers: noStore });
  }

  try {
    const pack = await packFor(viewer);
    const nextIndex = pack.revealedCount < pack.cards.length ? pack.revealedCount : null;
    const reel = nextIndex === null ? null : await reelForCard(pack.cards[nextIndex]);
    return NextResponse.json(
      { pack, nextIndex, reel },
      { headers: noStore },
    );
  } catch {
    return NextResponse.json(
      { error: "Das Wochenpack ist nicht erreichbar." },
      { status: 500, headers: noStore },
    );
  }
}

export async function POST(request: NextRequest) {
  const viewer = await getViewer();
  if (!allowed(viewer)) {
    return NextResponse.json({ error: "Nicht erlaubt." }, { status: 403, headers: noStore });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Ungültiger Aufruf." }, { status: 400, headers: noStore });
  }
  const raw =
    typeof body === "object" && body !== null && "expectedIndex" in body
      ? Number((body as { expectedIndex: unknown }).expectedIndex)
      : Number.NaN;
  if (!Number.isInteger(raw) || raw < 0 || raw > 6) {
    return NextResponse.json({ error: "Ungültiger Zug." }, { status: 400, headers: noStore });
  }

  try {
    const pack = await packFor(viewer);
    if (pack.revealedCount >= 7) {
      return NextResponse.json(
        { pack, revealedIndex: 6, reel: null },
        { headers: noStore },
      );
    }
    const revealed = await revealWeekPackCard({ weekKey: pack.weekKey, expectedIndex: raw });
    publishChange();
    const reel = await reelForCard(revealed.pack.cards[revealed.revealedIndex]);
    return NextResponse.json(
      { pack: revealed.pack, revealedIndex: revealed.revealedIndex, reel },
      { headers: noStore },
    );
  } catch {
    return NextResponse.json(
      { error: "Der Zug konnte nicht gespeichert werden." },
      { status: 500, headers: noStore },
    );
  }
}
