import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import type { FamilyViewer, Viewer } from "@/lib/access";
import { getTvPageViewer, getViewer } from "@/lib/auth";
import { publishChange } from "@/lib/events";
import { KistenError, addMissingIngredients } from "@/lib/kisten/store";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

function allowed(viewer: Viewer | null): viewer is FamilyViewer {
  return (
    viewer !== null &&
    viewer.kind === "family" &&
    (viewer.role === "ADMIN" || viewer.role === "FAMILY" || viewer.role === "TV")
  );
}

/** Setzt die fehlenden Zutaten eines gezogenen Gerichts auf die Einkaufsliste. */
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
  const raw = (typeof body === "object" && body !== null ? body : {}) as {
    recipeId?: unknown;
    names?: unknown;
  };
  const recipeId = typeof raw.recipeId === "string" ? raw.recipeId.slice(0, 80) : "";
  const names = Array.isArray(raw.names)
    ? raw.names.filter((name): name is string => typeof name === "string").slice(0, 40)
    : [];
  if (!recipeId || names.length === 0) {
    return NextResponse.json({ error: "Die Anfrage ist unvollständig. Lade die Seite neu und versuche es erneut." }, { status: 400, headers: noStore });
  }
  try {
    const result = await addMissingIngredients({
      recipeId,
      names,
      personId: viewer.kind === "family" ? viewer.personId : null,
    });
    publishChange();
    revalidatePath("/einkauf");
    revalidatePath("/einkauf");
    return NextResponse.json(result, { headers: noStore });
  } catch (error) {
    if (error instanceof KistenError) {
      return NextResponse.json({ error: error.message }, { status: 404, headers: noStore });
    }
    return NextResponse.json(
      { error: "Die Einkaufsliste wurde nicht ergänzt. Versuche es erneut." },
      { status: 500, headers: noStore },
    );
  }
}
