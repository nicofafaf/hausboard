import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import EssenShell from "@/components/essen/EssenShell";
import KochDuell from "@/components/essen/KochDuell";
import AutoRefresh from "@/components/ui/AutoRefresh";
import { prisma } from "@/lib/db";
import { getViewer } from "@/lib/auth";
import { isHousehold } from "@/lib/access";
import { todayKey, weekKeyOf } from "@/lib/date";
import { duelResultText } from "@/lib/wochenpack/duel";
import { latestDuel, recentDuels } from "@/lib/wochenpack/duelStore";
import { startDuelAction } from "@/lib/wochenpack/duelActions";
import { BOXES } from "@/lib/wochenpack/stages";
import "./duell.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Koch-Duell · Essen · HausBoard" };

function dayLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
  });
}

export default async function DuellPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (viewer?.kind === "family" && viewer.role === "TV") redirect("/tv/essen/duell");
  const family = isHousehold(viewer);
  const viewerId = viewer?.kind === "family" ? viewer.personId : null;

  const [duel, recent, people] = await Promise.all([
    latestDuel(),
    recentDuels(5),
    family
      ? prisma.person.findMany({
          where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  const open = Boolean(duel && duel.status !== "done");
  const finished = recent.filter((entry) => entry.status === "done");

  return (
    <EssenShell
      title="Koch-Duell"
      sentence="Zwei Personen, eine Kiste. Jeder zieht verdeckt, erst danach wird verglichen."
      week={weekKeyOf(todayKey()).split("-W")[1]}
      back={{ href: "/essen" }}
      action={<Link href="/essen">Essen</Link>}
    >
      {params.fehler ? (
        <p className="ess__notice" role="status">
          {params.fehler}
        </p>
      ) : null}

      <KochDuell
        duel={duel}
        viewerId={viewerId}
        canDraw={family}
        mode="phone"
      />
      <AutoRefresh enabled={open} />

      {family ? (
        open ? (
          <section className="kduell__next">
            <h2>Das Duell läuft.</h2>
            <p>
              Beide Karten bleiben verdeckt, bis die zweite Person gezogen hat.
              Jede Person zieht auf ihrem eigenen Gerät.
            </p>
          </section>
        ) : people.length < 2 ? (
          <section className="kduell__next">
            <h2>Es braucht zwei Personen.</h2>
            <p>Im Haushalt sind gerade weniger als zwei Familienmitglieder aktiv.</p>
          </section>
        ) : (
          <section className="kduell__next" id="neu">
            <p className="kduell__kicker">Neues Duell</p>
            <h2>Wer zieht mit?</h2>
            <form action={startDuelAction} className="kduell__form">
              <label>
                <span>Person A</span>
                <select name="playerAId" required defaultValue="">
                  <option value="" disabled>
                    wählen
                  </option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Person B</span>
                <select name="playerBId" required defaultValue="">
                  <option value="" disabled>
                    wählen
                  </option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Kiste</span>
                <select name="boxId" defaultValue="alltag">
                  {BOXES.map((box) => (
                    <option key={box.id} value={box.id}>
                      {box.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="kduell__button">
                Duell starten
              </button>
            </form>
            <p className="kduell__small">
              Die Kiste kostet hier keine Taler. Es gibt keinen Einsatz und keinen
              Verlust. Gäste und Nur-TV schauen nur zu.
            </p>
          </section>
        )
      ) : (
        <p className="kduell__watch">
          Du siehst zu. Nur angemeldete Familienmitglieder starten und ziehen ein
          Duell.
        </p>
      )}

      {finished.length > 0 ? (
        <section className="kduell__history" aria-label="Letzte Koch-Duelle">
          <h2>Letzte Duelle</h2>
          <ul>
            {finished.map((entry) => (
              <li key={entry.id}>
                <span>{dayLabel(entry.createdAt)}</span>
                <strong>
                  {entry.playerAName} gegen {entry.playerBName}
                </strong>
                <span>
                  {duelResultText({
                    outcome: entry.outcome,
                    playerAName: entry.playerAName,
                    playerBName: entry.playerBName,
                  })}
                </span>
                <small>
                  {entry.cardA?.name} · {entry.cardB?.name}
                </small>
              </li>
            ))}
          </ul>
          <Link href="/essen/sammlung">In der Sammlung ansehen</Link>
        </section>
      ) : null}
    </EssenShell>
  );
}
