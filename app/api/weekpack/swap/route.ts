import { NextResponse, type NextRequest } from "next/server";
import type { FamilyViewer, Viewer } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { todayKey, weekKeyOf } from "@/lib/date";
import { publishChange } from "@/lib/events";
import { BOXES, type BoxId } from "@/lib/wochenpack/stages";
import { swapWeekPackCard, WeekPackSwapError } from "@/lib/wochenpack/store";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function allowed(viewer: Viewer | null): viewer is FamilyViewer {
  return (
    viewer !== null &&
    viewer.kind === "family" &&
    (viewer.role === "ADMIN" || viewer.role === "FAMILY" || viewer.role === "TV")
  );
}

function boxFrom(value: unknown): BoxId | null {
  return typeof value === "string" && BOXES.some((box) => box.id === value)
    ? (value as BoxId)
    : null;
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
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400, headers: noStore });
  }
  const raw = body as { cardId?: unknown; boxId?: unknown };
  const cardId = typeof raw.cardId === "string" ? raw.cardId : "";
  const boxId = boxFrom(raw.boxId) ?? "alltag";
  if (!cardId) {
    return NextResponse.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400, headers: noStore });
  }

  try {
    const result = await swapWeekPackCard({
      weekKey: weekKeyOf(todayKey()),
      boxId,
      cardId,
    });
    publishChange();
    return NextResponse.json(
      { pack: result.pack, newStage: result.newStage, cost: result.cost },
      { headers: noStore },
    );
  } catch (error) {
    if (error instanceof WeekPackSwapError) {
      const status =
        error.code === "not_found"
          ? 404
          : error.code === "no_swap"
            ? 409
            : error.code === "taler"
              ? 402
              : 422;
      return NextResponse.json({ error: error.message, code: error.code }, { status, headers: noStore });
    }
    return NextResponse.json(
      { error: "Der Umtausch wurde nicht gespeichert. Versuche es erneut." },
      { status: 500, headers: noStore },
    );
  }
}
