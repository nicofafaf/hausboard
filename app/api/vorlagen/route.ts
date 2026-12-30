import { NextResponse } from "next/server";
import { ladeVorlagenStand, importiereVorlagen, gespeicherteBelohnungen } from "@/lib/vorlagen/import";

export const dynamic = "force-dynamic";

export async function GET() {
  const stand = await ladeVorlagenStand();
  const belohnungen = await gespeicherteBelohnungen();
  return NextResponse.json({
    stand,
    anzahl: {
      pakete: stand.pakete.length,
      aufgaben: stand.aufgaben.length,
      belohnungen: stand.belohnungen.length,
    },
    belohnungen,
  });
}

export async function POST(request: Request) {
  let body: { pakete?: unknown; belohnungen?: unknown; sonntag?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  const liste = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
  const ergebnis = await importiereVorlagen({
    pakete: liste(body.pakete),
    belohnungen: liste(body.belohnungen),
    sonntag: body.sonntag === true,
  });
  const stand = ergebnis.stand;
  return NextResponse.json({
    stand,
    neu: ergebnis.neu,
    anzahl: {
      pakete: stand.pakete.length,
      aufgaben: stand.aufgaben.length,
      belohnungen: stand.belohnungen.length,
    },
  });
}
