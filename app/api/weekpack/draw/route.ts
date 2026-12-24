import { NextResponse, type NextRequest } from "next/server";
import type { FamilyViewer, Viewer } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { publishChange } from "@/lib/events";
import { reelForCard } from "@/lib/wochenpack/reel";
import { ensureWeekPack, getWeekPack, revealWeekPackCard } from "@/lib/wochenpack/store";
import { BOXES, type BoxId } from "@/lib/wochenpack/stages";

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

function boxFrom(value: unknown): BoxId | null {
  return typeof value === "string" && BOXES.some((box) => box.id === value)
    ? (value as BoxId)
    : null;
}

async function packFor(viewer: FamilyViewer, boxId: BoxId) {
  const week = currentWeek();
  if (boxId === "alltag") return ensureWeekPack({ ...week, personId: viewer.personId, boxId });
  const pack = await getWeekPack(week.weekKey, boxId);
  if (!pack) throw new Error("Kiste nicht geöffnet.");
  return pack;
}

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  if (!allowed(viewer)) {
    return NextResponse.json({ error: "Dafür fehlt dir die Berechtigung. Melde dich mit einer berechtigten Person an." }, { status: 403, headers: noStore });
  }
  const boxId = boxFrom(request.nextUrl.searchParams.get("box")) ?? "alltag";

  try {
    const pack = await packFor(viewer, boxId);
    const nextIndex = pack.revealedCount < pack.cards.length ? pack.revealedCount : null;
    const reel = nextIndex === null ? null : await reelForCard(pack.cards[nextIndex], boxId);
    return NextResponse.json(
      { pack, nextIndex, reel },
      { headers: noStore },
    );
  } catch {
    return NextResponse.json(
      { error: "Das Wochenpack ist nicht erreichbar. Lade die Seite neu." },
      { status: 500, headers: noStore },
    );
  }
}

export async function POST(request: NextRequest) {
  const viewer = await getViewer();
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
    typeof body === "object" && body !== null && "expectedIndex" in body
      ? Number((body as { expectedIndex: unknown }).expectedIndex)
      : Number.NaN;
  const boxId = boxFrom(
    typeof body === "object" && body !== null && "boxId" in body
      ? (body as { boxId: unknown }).boxId
      : null,
  );
  if (!Number.isInteger(raw) || raw < 0 || raw > 6 || !boxId) {
    return NextResponse.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400, headers: noStore });
  }

  try {
    const pack = await packFor(viewer, boxId);
    if (pack.revealedCount >= pack.cards.length) {
      return NextResponse.json(
        { pack, revealedIndex: Math.max(0, pack.cards.length - 1), reel: null },
        { headers: noStore },
      );
    }
    const revealed = await revealWeekPackCard({
      weekKey: pack.weekKey,
      boxId,
      expectedIndex: raw,
    });
    publishChange();
    const reel = await reelForCard(revealed.pack.cards[revealed.revealedIndex], boxId);
    return NextResponse.json(
      {
        pack: revealed.pack,
        revealedIndex: revealed.revealedIndex,
        reel,
        newStage: revealed.newStage,
      },
      { headers: noStore },
    );
  } catch {
    return NextResponse.json(
      { error: "Der Zug wurde nicht gespeichert. Versuche es erneut." },
      { status: 500, headers: noStore },
    );
  }
}
