import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import GuestHome from "@/components/guest/GuestHome";
import LobbyResumeGate from "@/components/connect/LobbyResumeGate";
import Welcome from "@/components/ui/Welcome";
import HandyStart from "@/components/start/HandyStart";
import DesktopStart from "@/components/start/DesktopStart";
import W6Auftritt from "@/components/start/W6Auftritt";
import { getViewer } from "@/lib/auth";
import { getTvViewer } from "@/lib/tv/device";
import { remoteConnected } from "@/lib/tv/remoteServer";
import { loginMessageForError } from "@/lib/login/messages";
import { prisma } from "@/lib/db";
import { keyToUtc, todayKey, weekKeyOf } from "@/lib/date";
import { buildDeinTagView } from "@/lib/deintag/tag";
import { settlePendingCompletions, loadSnapshot } from "@/lib/repo";
import { loadMuellKarte } from "@/lib/muell/store";
import { muellKindsText } from "@/lib/muell/karte";
import { drawAssigneeMap } from "@/lib/zug/view";
import { figurAusPerson } from "@/lib/figur";
import { ladeZuhause } from "@/lib/tv/zuhause";
import { ladeSerie } from "@/lib/haushalt/serie";
import { ladeWochenzielFortschritt } from "@/lib/haushalt/wochenziel";
import { ladeSpieleabendTage, spieleabendHeute, SPIELEABEND_STANDARD } from "@/lib/haushalt/spieleabend";
import { readWeekDrawState } from "@/lib/zug/server";
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";

export const dynamic = "force-dynamic";

/**
 * Start „/“: am Handy Aufbau der neuen TV-Seiten (Keyart heute.jpg
 * vollflächig, Titelblock, Karten, unten Zurück und Start), am Rechner ab
 * 1024 px großer Textblock links, Keyart rechts und die fünf Karten darunter.
 * Die erste Ansicht nach dem Login landet hier.
 */
export default async function TodayStartPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  // Der Fernseher zeigt als Einstieg nur die Verbindungsseite mit Code und QR.
  if (await getTvViewer()) redirect("/empfang");
  const viewer = await getViewer();
  if (!viewer) {
    const params = await searchParams;
    return <Welcome message={loginMessageForError(params.fehler)} />;
  }
  if (viewer.kind === "family" && viewer.role === "TV") redirect("/empfang");

  // Ein bereits verbundenes Handy öffnet direkt die Steuerung, ohne Code.
  const remoteIdentity =
    viewer.kind === "family"
      ? { personId: viewer.personId, name: viewer.name, role: viewer.role }
      : { personId: null, name: "Gast", role: "GUEST" };
  if (await remoteConnected(remoteIdentity)) redirect("/fernbedienung/steuern");

  // Kurzlebige Lobby-Gäste (ohne Familiencode) sehen nur ihre Rolle: zurück
  // zur Lobby bzw. zum Codefeld. Gäste mit Familien-Gastcode behalten ihren Start.
  const dayKey = todayKey();
  if (viewer.kind === "guest") {
    if (!viewer.hasGuestCode) redirect("/verbinden");
    return (
      <>
        <LobbyResumeGate />
        <GuestHome
          name="Gast"
          photo={null}
          figur={figurAusPerson(null)}
          tagKey={dayKey}
          personId={viewer.sessionId}
        />
      </>
    );
  }
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") {
    // W4 P8: Gäste sehen nur ihre eigenen Sachen, mit ihrer eigenen Figur.
    let gastFigur = figurAusPerson(null);
    try {
      const gastSnapshot = await loadSnapshot(dayKey);
      gastFigur = figurAusPerson(gastSnapshot.people.find((person) => person.id === viewer.personId) ?? null);
    } catch {
      // Ohne Daten bleibt die ruhige Standardfigur.
    }
    return (
      <>
        <LobbyResumeGate />
        <GuestHome
          name={viewer.name}
          photo={viewer.photo}
          figur={gastFigur}
          tagKey={dayKey}
          personId={viewer.personId}
        />
      </>
    );
  }

  await settlePendingCompletions();

  const [snapshot, drawState, muell, account] = await Promise.all([
    loadSnapshot(dayKey),
    readWeekDrawState(weekKeyOf(dayKey)),
    loadMuellKarte(dayKey),
    prisma.talerAccount.findUnique({ where: { id: "haushalt" }, select: { balance: true } }),
  ]);
  const drawAssignees = drawAssigneeMap(drawState.record);

  const view = buildDeinTagView({
    snapshot,
    viewer: { personId: viewer.personId, name: viewer.name },
    dayKey,
    drawAssignees,
    talerBalance: account?.balance ?? 0,
    muell,
  });

  // W7 P2: Sprache aus dem eigenen Cookie; Vorgabe Deutsch.
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const startTexte = {
    titel: t(sprache, "start.titel"),
    ariaStart: t(sprache, "start.ariaStart"),
    figur: t(sprache, "start.figur"),
    figurOeffnen: t(sprache, "start.figurOeffnen"),
    spieleabend: t(sprache, "start.spieleabend"),
    serie1: t(sprache, "start.serie1"),
    serieN: t(sprache, "start.serieN"),
    zuhause: t(sprache, "start.zuhause"),
    bereiche: t(sprache, "start.bereiche"),
    tvSteuern: t(sprache, "start.tvSteuern"),
    wochenzielVon: t(sprache, "start.wochenzielVon"),
  };

  const openToday = view.today.length;
  const dateLabel = new Intl.DateTimeFormat(sprache === "en" ? "en-GB" : "de-DE", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(keyToUtc(dayKey));
  const taskSentence =
    openToday === 0
      ? t(sprache, "start.heuteNichts")
      : openToday === 1
        ? t(sprache, "start.heute1")
        : mitWerten(t(sprache, "start.heuteN"), { n: openToday });
  const wasteSentence = muell.next
    ? mitWerten(t(sprache, "start.muellZeile"), { when: muell.next.when.toLowerCase(), kinds: muellKindsText(muell.next) })
    : muell.configured
      ? t(sprache, "start.muellKommt")
      : t(sprache, "start.muellLeer");
  const status = `${taskSentence} ${wasteSentence}`;
  const field =
    openToday === 0
      ? t(sprache, "start.allesErledigt")
      : openToday === 1
        ? mitWerten(t(sprache, "start.aufgabeOffen"), { n: openToday })
        : mitWerten(t(sprache, "start.aufgabenOffen"), { n: openToday });

  // Dieselbe Figur wie in der Figuren-Werkstatt: W3-JSON, sonst alter Seed.
  const eigenePerson = snapshot.people.find((person) => person.id === viewer.personId) ?? null;
  const eigeneFigur = figurAusPerson(eigenePerson);
  // W4 P4: ruhige Zeile mit Figuren, wer gerade da ist.
  const zuhause = await ladeZuhause(dayKey);
  // W4 P10: ruhige Serie der angemeldeten Person.
  const serie = await ladeSerie(viewer.personId, dayKey);
  // W5 P6: ruhiger Wochenziel-Balken am Handy.
  const wochenziel = await ladeWochenzielFortschritt(viewer.personId, dayKey);
  // W5 P3: Handy erinnert an den Spieleabend.
  const spieleabend = spieleabendHeute(dayKey, (await ladeSpieleabendTage()) ?? [...SPIELEABEND_STANDARD]);

  // Schmale Fenster zeigen den Handy-Aufbau, breite Fenster (ab 1024 px)
  // den Rechner-Aufbau. Die Umschaltung macht das CSS.
  return (
    <>
      <LobbyResumeGate />
      {/* W6 P7: kurzer, ruhiger Auftritt am Handy (sessionStorage, reduced motion aus). */}
      <W6Auftritt figur={eigeneFigur} name={viewer.name} />
      <DesktopStart
        dateLabel={dateLabel}
        status={status}
        field={field}
        figur={eigeneFigur}
        tagKey={dayKey}
        personId={viewer.personId}
        name={viewer.name}
        zuhause={zuhause}
        spieleabend={spieleabend}
        texte={startTexte}
      />
      <HandyStart
        dateLabel={dateLabel}
        status={status}
        field={field}
        feldHref="/tag"
        figur={eigeneFigur}
        tagKey={dayKey}
        personId={viewer.personId}
        name={viewer.name}
        zuhause={zuhause}
        serie={serie}
        spieleabend={spieleabend}
        wochenziel={wochenziel}
        texte={startTexte}
        sprache={sprache}
      />
    </>
  );
}
