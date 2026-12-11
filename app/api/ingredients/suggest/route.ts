import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) {
    return NextResponse.json({ names: [] }, { status: 403, headers: noStore });
  }
  const query = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 40);
  if (query.length < 2) {
    return NextResponse.json({ names: [] }, { headers: noStore });
  }
  const rows = await prisma.ingredient.findMany({
    where: { name: { contains: query, mode: "insensitive" } },
    distinct: ["name"],
    orderBy: { name: "asc" },
    take: 8,
    select: { name: true },
  });
  return NextResponse.json(
    { names: rows.map((row) => row.name) },
    { headers: noStore },
  );
}
