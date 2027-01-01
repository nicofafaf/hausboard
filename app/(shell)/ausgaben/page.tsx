import type { Metadata } from "next";
import { cookies } from "next/headers";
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
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import "./ausgaben.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ausgaben · HausBoard" };

const MONATE_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Englisches Monatslabel, z. B. „January 2027“. */
function monatText(monat: string, sprache: "de" | "en"): string {
  const [jahr, m] = monat.split("-");
  if (sprache !== "en") return monat;
  return `${MONATE_EN[Number(m) - 1] ?? m} ${jahr}`;
}

/** W6 P11 / W8 P1: Ruhige Zahlenblöcke, keine Diagramme, in DE und EN. */
export default async function AusgabenPage() {
  const viewer = await requireHouseholdPage();
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
  const label = (monat: string, fallback: string) => (sprache === "en" ? monatText(monat, "en") : fallback);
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
  const postenText = (n: number) => (n === 1 ? tr("ausgaben.posten1") : tr("ausgaben.postenN", { n }));

  return (
    <DetailPage
      title={tr("ausgaben.titel")}
      icon="list"
      nav={navFor(viewer.role)}
      activeHref="/ausgaben"
      back={{ href: "/mehr", label: t(sprache, "nav.more") }}
    >
      <section className="hero">
        <p className="eyebrow">{tr("ausgaben.titel")}</p>
        <h1 className="hero__title">
          <Icon name="list" size={28} /> {tr("ausgaben.frage")}
        </h1>
      </section>

      <section className="ausgaben__zahlen" aria-label={tr("ausgaben.summen")} data-ausgaben-zahlen>
        <div className="ausgaben__block" data-ausgaben-monat={monat}>
          <span className="ausgaben__label">{label(monat, monatLabel(monat))}</span>
          <strong className="ausgaben__wert" data-ausgaben-wert="monat">
            {formatEuroCents(dieserMonat.totalCents)}
          </strong>
          <span className="ausgaben__fuss">
            {dieserMonat.anzahl === 0 ? tr("ausgaben.nochNichts") : postenText(dieserMonat.anzahl)}
          </span>
        </div>
        <div className="ausgaben__block" data-ausgaben-monat={letzterMonat}>
          <span className="ausgaben__label">{label(letzterMonat, monatLabel(letzterMonat))}</span>
          <strong className="ausgaben__wert" data-ausgaben-wert="vormonat">
            {formatEuroCents(vorigerMonat.totalCents)}
          </strong>
          <span className="ausgaben__fuss">
            {vorigerMonat.anzahl === 0 ? tr("ausgaben.nichts") : postenText(vorigerMonat.anzahl)}
          </span>
        </div>
      </section>

      <Karte as="section" className="ausgaben__karte">
        <h2 className="panel__title">
          <Icon name="book" size={20} /> {tr("ausgaben.monate")}
        </h2>
        {monate.length === 0 ? (
          <Leer title={tr("ausgaben.leerTitel")} text={tr("ausgaben.leerText")} symbol="list" />
        ) : (
          <ul className="ausgaben__monate" data-ausgaben-monateliste>
            {monate.map((eintrag) => (
              <li key={eintrag.monat} className="ausgaben__monat" data-ausgaben-monat-zeile={eintrag.monat}>
                <span className="ausgaben__monat-name">{label(eintrag.monat, eintrag.label)}</span>
                <span className="ausgaben__monat-anzahl">{postenText(eintrag.anzahl)}</span>
                <strong className="ausgaben__monat-wert">{formatEuroCents(eintrag.totalCents)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Karte>

      <Karte as="section" className="ausgaben__karte">
        <h2 className="panel__title">
          <Icon name="list" size={20} /> {tr("ausgaben.einkauf")}
        </h2>
        <p className="ausgaben__hinweis">{tr("ausgaben.einkaufHinweis")}</p>
        {einkauf.length === 0 ? (
          <p className="ausgaben__leer">{tr("ausgaben.leerEinkauf")}</p>
        ) : (
          <ul className="ausgaben__liste" data-ausgaben-einkauf>
            {einkauf.map((item) => (
              <li key={item.id} className="ausgaben__eintrag">
                <span className="ausgaben__eintrag-titel">
                  {item.name}
                  {item.done ? <span className="ausgaben__tag"> {tr("ausgaben.erledigt")}</span> : null}
                </span>
                <AusgabenBetrag
                  art="einkauf"
                  id={item.id}
                  titel={tr("ausgaben.betragFuer", { name: item.name })}
                  cents={item.costCents}
                  sprache={sprache}
                />
              </li>
            ))}
          </ul>
        )}
        <p className="ausgaben__link">
          <a href="/einkauf">{tr("ausgaben.zurListe")}</a>
        </p>
      </Karte>

      <Karte as="section" className="ausgaben__karte">
        <h2 className="panel__title">
          <Icon name="settings" size={20} /> {tr("ausgaben.aufgaben")}
        </h2>
        <p className="ausgaben__hinweis">{tr("ausgaben.aufgabenHinweis")}</p>
        {tasks.length === 0 ? (
          <p className="ausgaben__leer">{tr("ausgaben.leerAufgabe")}</p>
        ) : (
          <ul className="ausgaben__liste" data-ausgaben-aufgaben>
            {tasks.map((task) => (
              <li key={task.id} className="ausgaben__eintrag">
                <AusgabenBetrag art="aufgabe" id={task.id} titel={task.title} cents={task.costCents} sprache={sprache} />
              </li>
            ))}
          </ul>
        )}
      </Karte>
    </DetailPage>
  );
}
