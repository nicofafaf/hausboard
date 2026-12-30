import { NextResponse } from "next/server";
import { isDayKey, todayKey } from "@/lib/date";
import { ladeRueckblick, sichereWochenStatistik } from "@/lib/haushalt/wochenStatistik";

export const dynamic = "force-dynamic";

function tagAus(request: Request): string {
  const url = new URL(request.url);
  const raw = url.searchParams.get("tag");
  return raw && isDayKey(raw) ? raw : todayKey();
}

export async function GET(request: Request) {
  const ansicht = await ladeRueckblick(tagAus(request));
  return NextResponse.json(ansicht);
}

export async function POST(request: Request) {
  const stats = await sichereWochenStatistik(tagAus(request));
  return NextResponse.json({ stats });
}
