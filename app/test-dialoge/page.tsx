import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import TestDialoge from "@/components/test/TestDialoge";
import { requireHouseholdPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { taskMoment } from "@/lib/moments/moments";
import { getVapidConfig } from "@/lib/push/config";
import { testDialogAus } from "@/lib/test/dialoge";
import { leseSprache, SPRACHE_COOKIE } from "@/lib/i18n/sprache";
import {
  applyKopfgeldAction,
  closeKopfgeldRoom,
  joinKopfgeldPlayer,
  openTvKopfgeldRoom,
} from "@/lib/kopfgeld/runtime";
import { kopfgeldNameForViewer, kopfgeldPlayerIdForViewer } from "@/lib/kopfgeld/server";
import {
  applyNullstundeAction,
  closeNullstundeRoom,
  joinNullstundePlayer,
  openTvNullstundeRoom,
} from "@/lib/nullstunde/runtime";
import { nullstundeNameForViewer, nullstundePlayerIdForViewer } from "@/lib/nullstunde/server";
import {
  applySchwarzmarktAction,
  closeSchwarzmarktRoom,
  joinSchwarzmarktPlayer,
  openTvSchwarzmarktRoom,
} from "@/lib/schwarzmarkt/runtime";
import { schwarzmarktNameForViewer, schwarzmarktPlayerIdForViewer } from "@/lib/schwarzmarkt/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Testdialoge · HausBoard", robots: { index: false } };

/**
 * W9 P3: Nur für Prüfläufe. Ohne `HAUSBOARD_TEST_DIALOGE=1` gibt es die Seite
 * nicht (404). Mit Flag und `?test_dialog=task|moment|abend` öffnet sie die
 * echten Dialog-Bauteile mit echten Daten aus der Datenbank.
 */
export default async function TestDialogePage({
  searchParams,
}: {
  searchParams?: Promise<{
    test_dialog?: string | string[] | string[][];
    sprache?: string | string[] | string[][];
  }>;
}) {
  if (process.env.HAUSBOARD_TEST_DIALOGE !== "1") notFound();
  const viewer = await requireHouseholdPage();
  const params = searchParams ? await searchParams : undefined;
  const dialog = testDialogAus(params?.test_dialog, [
    "task",
    "moment",
    "moment-tv",
    "abend",
    "kopfgeld",
    "nullstunde",
    "schwarzmarkt",
    "fehler",
  ]);
  // W10 P2: Sprache aus Cookie; ?sprache=en|de überschreibt nur diese Testseite.
  const rohSprache = Array.isArray(params?.sprache) ? params?.sprache[0] : params?.sprache;
  const spracheParam = Array.isArray(rohSprache) ? rohSprache[0] : rohSprache;
  const sprache =
    spracheParam === "en" || spracheParam === "de"
      ? spracheParam
      : leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);

  // W9 P3: Echte laufende Partie im Speicher anlegen und zur echten Hand-Seite
  // mit Testauslöser weiterleiten. Nur für Prüfläufe (Flag oben).
  if (dialog === "kopfgeld" || dialog === "nullstunde" || dialog === "schwarzmarkt") {
    const tvId = "tv:test-dialoge";
    const now = Date.now();
    if (dialog === "kopfgeld") {
      const meId = kopfgeldPlayerIdForViewer(viewer);
      if (!meId) notFound();
      const code = "9101";
      closeKopfgeldRoom(code);
      openTvKopfgeldRoom(tvId, code, now);
      joinKopfgeldPlayer(code, { id: meId, name: kopfgeldNameForViewer(viewer), istGast: false }, now);
      joinKopfgeldPlayer(code, { id: "p:test-zwei", name: "Test zwei", istGast: false }, now);
      applyKopfgeldAction(code, { art: "tv", tvId }, { type: "START" }, now);
      redirect(`/kopfgeld/${code}?test_dialog=hand`);
    }
    if (dialog === "nullstunde") {
      const meId = nullstundePlayerIdForViewer(viewer);
      if (!meId) notFound();
      const code = "9102";
      closeNullstundeRoom(code);
      openTvNullstundeRoom(tvId, code, now);
      joinNullstundePlayer(code, { id: meId, name: nullstundeNameForViewer(viewer), istGast: false }, now);
      for (const n of ["Test zwei", "Test drei", "Test vier"]) {
        joinNullstundePlayer(code, { id: `p:test-${n}`, name: n, istGast: false }, now);
      }
      applyNullstundeAction(code, { art: "tv", tvId }, { type: "START" }, now);
      redirect(`/nullstunde/${code}?test_dialog=dossier`);
    }
    {
      const meId = schwarzmarktPlayerIdForViewer(viewer);
      if (!meId) notFound();
      const code = "9103";
      closeSchwarzmarktRoom(code);
      openTvSchwarzmarktRoom(tvId, code, now);
      joinSchwarzmarktPlayer(code, { id: meId, name: schwarzmarktNameForViewer(viewer), istGast: false }, now);
      for (const n of ["Test zwei", "Test drei"]) {
        joinSchwarzmarktPlayer(code, { id: `p:test-${n}`, name: n, istGast: false }, now);
      }
      applySchwarzmarktAction(code, { art: "tv", tvId }, { type: "START" }, now);
      redirect(`/schwarzmarkt/${code}?test_dialog=tresor`);
    }
  }

  let task = null as {
    id: string;
    title: string;
    areaId: string;
    areaName: string;
    points: number;
    daysSince: number | null;
    overdue: boolean;
  } | null;
  let people: { id: string; name: string; photo: string | null }[] = [];
  let moment = null as ReturnType<typeof taskMoment> | null;
  let publicKey = "";

  if (dialog === "task" || dialog === "moment" || dialog === "moment-tv") {
    const [dbTask, dbPeople] = await Promise.all([
      prisma.task.findFirst({
        where: { deletedAt: null, archivedAt: null },
        include: { area: { select: { name: true } } },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      }),
      prisma.person.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, photo: true },
        orderBy: { id: "asc" },
        take: 6,
      }),
    ]);
    people = dbPeople;
    if (dbTask) {
      task = {
        id: dbTask.id,
        title: dbTask.title,
        areaId: dbTask.areaId,
        areaName: dbTask.area.name,
        points: dbTask.points,
        daysSince: null,
        overdue: false,
      };
      moment = taskMoment({ title: dbTask.title, points: dbTask.points, taler: 0 });
    }
  }
  if (dialog === "abend") {
    publicKey = (await getVapidConfig())?.publicKey ?? "";
  }

  return (
    <TestDialoge dialog={dialog} task={task} people={people} moment={moment} publicKey={publicKey} sprache={sprache} />
  );
}
