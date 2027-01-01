import type { Metadata } from "next";
import DetailPage from "@/components/shell/DetailPage";
import AusgabenBetrag from "@/components/haushalt/AusgabenBetrag";
import { Icon, Karte, Leer } from "@/components/ui/hb";
import { requireHouseholdPage } from "@/lib/auth";
import { navFor } from "@/lib/shell/nav";
import { prisma } from "@/lib/db";
import { todayKey } from "@/lib/date";
import {
  formatEuroCents,
  ladeAusgabenPosten,
  monatKey,
  monatLabel,
  monatPlus,
  summeFuerMonat,
  summeJeMonat,
} from "@/lib/haushalt/ausgaben";
import "./ausgaben.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ausgaben · HausBoard" };

/** W6 P11: Ruhige Zahlenblöcke, keine Diagramme, keine Leuchteffekte. */
export default async function AusgabenPage() {
  const viewer = await requireHouseholdPage();
  const heute = todayKey();
  const monat = monatKey(heute);
  const letzterMonat = monatPlus(monat, -1);

  const [posten, tasks, einkauf] = await Promise.all([
    ladeAusgabenPosten(),
    prisma.task.findMany({
      where: { costCents: { not: null }, deletedAt: null },
      select: { id: true, title: true, costCents: true },
      orderBy: { title: "asc" },
    }),
    prisma.shoppingItem.findMany({
      where: { costCents: { not: null }, deletedAt: null },
      select: { id: true, name: true, costCents: true, done: true },
      orderBy: [{ done: "asc" }, { createdAt: "desc" }],
      take: 12,
    }),
  ]);

  const dieserMonat = summeFuerMonat(posten, monat);
  const vorigerMonat = summeFuerMonat(posten, letzterMonat);
  const monate = summeJeMonat(posten).slice(0, 6);

  return (
    <DetailPage
      title="Ausgaben"
      icon="list"
      nav={navFor(viewer.role)}
      activeHref="/ausgaben"
      back={{ href: "/mehr", label: "Mehr" }}
    >
      <section className="hero">
        <p className="eyebrow">Ausgaben</p>
        <h1 className="hero__title">
          <Icon name="list" size={28} /> Was hat es gekostet?
        </h1>
      </section>

      <section className="ausgaben__zahlen" aria-label="Summen" data-ausgaben-zahlen>
        <div className="ausgaben__block" data-ausgaben-monat={monat}>
          <span className="ausgaben__label">{monatLabel(monat)}</span>
          <strong className="ausgaben__wert" data-ausgaben-wert="monat">
            {formatEuroCents(dieserMonat.totalCents)}
          </strong>
          <span className="ausgaben__fuss">
            {dieserMonat.anzahl === 0 ? "Noch nichts erfasst" : `${dieserMonat.anzahl} ${dieserMonat.anzahl === 1 ? "Posten" : "Posten"}`}
          </span>
        </div>
        <div className="ausgaben__block" data-ausgaben-monat={letzterMonat}>
          <span className="ausgaben__label">{monatLabel(letzterMonat)}</span>
          <strong className="ausgaben__wert" data-ausgaben-wert="vormonat">
            {formatEuroCents(vorigerMonat.totalCents)}
          </strong>
          <span className="ausgaben__fuss">
            {vorigerMonat.anzahl === 0 ? "Nichts erfasst" : `${vorigerMonat.anzahl} Posten`}
          </span>
        </div>
      </section>

      <Karte as="section" className="ausgaben__karte">
        <h2 className="panel__title">
          <Icon name="book" size={20} /> Monate
        </h2>
        {monate.length === 0 ? (
          <Leer
            title="Noch keine Ausgaben."
            text="Trag bei einer Aufgabe oder einem Einkauf einen Betrag ein. Die Summe erscheint hier im Monat der Erledigung."
            symbol="list"
          />
        ) : (
          <ul className="ausgaben__monate" data-ausgaben-monateliste>
            {monate.map((eintrag) => (
              <li key={eintrag.monat} className="ausgaben__monat" data-ausgaben-monat-zeile={eintrag.monat}>
                <span className="ausgaben__monat-name">{eintrag.label}</span>
                <span className="ausgaben__monat-anzahl">
                  {eintrag.anzahl} {eintrag.anzahl === 1 ? "Posten" : "Posten"}
                </span>
                <strong className="ausgaben__monat-wert">{formatEuroCents(eintrag.totalCents)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Karte>

      <Karte as="section" className="ausgaben__karte">
        <h2 className="panel__title">
          <Icon name="list" size={20} /> Einkauf
        </h2>
        <p className="ausgaben__hinweis">
          Erledigte Einkäufe zählen im Monat des Abhakens. Offene Einträge kannst du schon vormerken.
        </p>
        {einkauf.length === 0 ? (
          <p className="ausgaben__leer">Noch kein Einkauf mit Betrag.</p>
        ) : (
          <ul className="ausgaben__liste" data-ausgaben-einkauf>
            {einkauf.map((item) => (
              <li key={item.id} className="ausgaben__eintrag">
                <span className="ausgaben__eintrag-titel">
                  {item.name}
                  {item.done ? <span className="ausgaben__tag"> erledigt</span> : null}
                </span>
                <AusgabenBetrag art="einkauf" id={item.id} titel={`Betrag für ${item.name}`} cents={item.costCents} />
              </li>
            ))}
          </ul>
        )}
        <p className="ausgaben__link">
          <a href="/einkauf">Zur Einkaufsliste</a>
        </p>
      </Karte>

      <Karte as="section" className="ausgaben__karte">
        <h2 className="panel__title">
          <Icon name="settings" size={20} /> Aufgaben
        </h2>
        <p className="ausgaben__hinweis">
          Aufgaben zählen im Monat der Erledigung. Kosten änderst du auch beim Bearbeiten unter Verwalten.
        </p>
        {tasks.length === 0 ? (
          <p className="ausgaben__leer">Noch keine Aufgabe mit Betrag.</p>
        ) : (
          <ul className="ausgaben__liste" data-ausgaben-aufgaben>
            {tasks.map((task) => (
              <li key={task.id} className="ausgaben__eintrag">
                <AusgabenBetrag art="aufgabe" id={task.id} titel={task.title} cents={task.costCents} />
              </li>
            ))}
          </ul>
        )}
      </Karte>
    </DetailPage>
  );
}
