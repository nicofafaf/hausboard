import { NextResponse, type NextRequest } from "next/server";
import type { FamilyViewer, Viewer } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { loadChronik } from "@/lib/mythic/chronik";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function allowed(viewer: Viewer | null): viewer is FamilyViewer {
  return (
    viewer !== null &&
    viewer.kind === "family" &&
    (viewer.role === "ADMIN" || viewer.role === "FAMILY" || viewer.role === "TV")
  );
}

/** Hauschronik für Handy und TV; nur angemeldete Haushaltsgeräte. */
export async function GET(_request: NextRequest) {
  void _request;
  const viewer = await getTvPageViewer();
  if (!allowed(viewer)) {
    return NextResponse.json({ error: "Dafür fehlt dir die Berechtigung. Melde dich mit einer berechtigten Person an." }, { status: 403, headers: noStore });
  }
  try {
    const entries = await loadChronik();
    return NextResponse.json({ entries }, { headers: noStore });
  } catch {
    return NextResponse.json(
      { error: "Die Hauschronik ist nicht erreichbar. Lade die Seite neu." },
      { status: 500, headers: noStore },
    );
  }
}
