import type { Metadata } from "next";
import { forbidden, redirect } from "next/navigation";
import TvFigurBuehne from "@/components/tv/TvFigurBuehne";
import TvPagePresence from "@/components/tv/TvPagePresence";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { figurAusPerson } from "@/lib/figur";
import { prisma } from "@/lib/db";
import { testDialogAus } from "@/lib/test/dialoge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Figuren · TV · HausBoard" };

/** Welle W3: große TV-Präsentation aller Haushaltsfiguren mit warmem Licht. */
export default async function TvFigurPage({
  searchParams,
}: {
  searchParams?: Promise<{ test_dialog?: string | string[] | string[][] }>;
}) {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();

  const people = await prisma.person.findMany({
    where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
    orderBy: [{ rotationOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      figurJson: true,
      avatarSeed: true,
      bodyStyle: true,
      hairStyle: true,
      beardStyle: true,
      browsStyle: true,
    },
  });
  const figuren = people.slice(0, 6).map((person) => ({
    id: person.id,
    name: person.name,
    figur: figurAusPerson(person),
  }));

  return (
    <>
      <TvPagePresence stage="heute" title="Figuren" hint="Figuren" />
      <TvFigurBuehne
        figuren={figuren}
        startPose={testDialogAus((searchParams ? await searchParams : undefined)?.test_dialog, ["figur-pose"]) ? "jubeln" : "stehen"}
      />
    </>
  );
}
