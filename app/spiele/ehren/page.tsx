import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { AREA_NAV, GUEST_NAV } from "@/lib/shell/nav";
import {
  ALBUM_GROESSE,
  ALBUM_KARTEN,
  ladeAlbum,
  type AlbumStand,
} from "@/lib/spiele/album";
import { ladeRekordbuch, rekordWert, type RekordbuchZeile } from "@/lib/spiele/rekorde";
import {
  FIGUREN,
  RUHM_ART_LABEL,
  ladeRuhmesregal,
  type RuhmFigurDefinition,
  type RuhmesZeile,
} from "@/lib/spiele/ruhm";
import "./ehren.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ruhmesregal · HausBoard" };

function tag(value: Date): string {
  return value.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });
}

interface Rekordgruppe {
  metric: string;
  name: string;
  rows: RekordbuchZeile[];
}

interface PersonenRegal {
  personId: string;
  personName: string;
  rows: RuhmesZeile[];
}

/**
 * Ruhmesregal und Rekordbuch am Handy. Das Regal hat sechs Fächer – je eine
 * Figur (Wettmeister, Kleine Flamme, Talerhüter, Mondwächter, Schlüsselwart,
 * Chronistin) – und zeigt Auszeichnungen, Missionen und Titel je Person mit
 * Zähler und letztem Datum, ruhig und ohne Countdown. Darunter das Rekordbuch
 * mit den Bestwerten je Person und Datum. Nur Haushaltspersonen, Gäste nie.
 */
export default async function EhrenPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest" || (viewer.kind === "family" && viewer.role === "GUEST");

  let ruhm: RuhmesZeile[] = [];
  let rekorde: RekordbuchZeile[] = [];
  let album: AlbumStand = { personen: [], gesamt: ALBUM_GROESSE };
  try {
    [ruhm, rekorde] = await Promise.all([ladeRuhmesregal(), ladeRekordbuch()]);
  } catch {
    // Ohne Ablage bleibt die Seite ruhig leer.
  }
  try {
    album = await ladeAlbum();
  } catch {
    // Ohne Ablage bleibt das Album ruhig leer.
  }

  const figuren: Array<{ figur: RuhmFigurDefinition; personen: PersonenRegal[]; anzahl: number }> = FIGUREN.map(
    (figur) => {
      const eintraege = ruhm.filter((row) => row.figure === figur.id);
      const personen: PersonenRegal[] = [];
      for (const row of eintraege) {
        let person = personen.find((entry) => entry.personId === row.personId);
        if (!person) {
          person = { personId: row.personId, personName: row.personName, rows: [] };
          personen.push(person);
        }
        person.rows.push(row);
      }
      return { figur, personen, anzahl: eintraege.length };
    },
  );

  const gruppen: Rekordgruppe[] = [];
  for (const row of rekorde) {
    let gruppe = gruppen.find((entry) => entry.metric === row.metric);
    if (!gruppe) {
      gruppe = { metric: row.metric, name: row.metricName, rows: [] };
      gruppen.push(gruppe);
    }
    gruppe.rows.push(row);
  }

  return (
    <DetailPage
      title="Ruhmesregal"
      icon="trophy"
      context={<p className="stage__day">Ruhm und Bestwerte</p>}
      nav={guest ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/verlauf", label: "Verlauf" }}
    >
      <div className="ehren" data-ehren-root>
        <p className="ehren__leise">
          Auszeichnungen, Missionen und Titel je Person. Ruhig, ohne Countdown. Nur Haushaltspersonen.
        </p>

        <section className="ehren__block" aria-label="Ruhmesregal" data-ehren-ruhm>
          <h2 className="ehren__titel">Ruhmesregal</h2>
          {ruhm.length === 0 ? (
            <p className="ehren__leer" data-ehren-ruhm-leer>
              Noch leer. Eine beendete Partie trägt hier Auszeichnungen, Missionen und Titel ein.
            </p>
          ) : null}
          {figuren.map(({ figur, personen, anzahl }) => (
            <div
              key={figur.id}
              className="ehren__gruppe"
              data-ehren-figur={figur.id}
              data-ehren-figur-anzahl={anzahl}
            >
              <h3 className="ehren__gruppe-titel">{figur.name}</h3>
              <p className="ehren__sinn">{figur.sinn}</p>
              {personen.length === 0 ? (
                <p className="ehren__leer">Noch leer.</p>
              ) : (
                personen.map((person) => (
                  <div key={person.personId} className="ehren__person" data-ehren-person={person.personId}>
                    <p className="ehren__person-name">{person.personName}</p>
                    <ul className="ehren__liste">
                      {person.rows.map((row) => (
                        <li
                          key={row.id}
                          className="ehren__zeile"
                          data-ehren-ruhm-art={row.kind}
                          data-ehren-ruhm-titel={row.title}
                          data-ehren-ruhm-anzahl={row.count}
                        >
                          <span className="ehren__name">{row.title}</span>
                          <span className="ehren__wert">
                            {RUHM_ART_LABEL[row.kind]} · {row.count}× · zuletzt {tag(row.lastAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          ))}
        </section>

        <section className="ehren__block" aria-label="Album" data-ehren-album>
          <h2 className="ehren__titel">Album</h2>
          <p className="ehren__leise">
            FamilieParty · {album.gesamt} Karten. Jede gespielte Karte füllt die Sammlung.
          </p>
          {album.personen.length === 0 ? (
            <p className="ehren__leer" data-album-leer>
              Noch keine Karten gesammelt. Eine beendete Partie FamilieParty trägt sie hier ein.
            </p>
          ) : (
            album.personen.map((person) => (
              <div
                key={person.personId}
                className="ehren__gruppe"
                data-album-person={person.personId}
                data-album-anzahl={person.anzahl}
              >
                <p className="ehren__person-name">
                  {person.personName} · {person.anzahl} von {album.gesamt} Karten
                </p>
                <ul className="album__raster" data-album-raster>
                  {ALBUM_KARTEN.map((karte) => {
                    const gespielt = person.karten.includes(karte.id);
                    return (
                      <li
                        key={karte.id}
                        className={gespielt ? "album__karte is-gespielt" : "album__karte"}
                        data-album-karte={karte.id}
                        data-album-gespielt={gespielt ? "true" : "false"}
                        data-album-nummer={karte.nummer}
                      >
                        <span className="album__nummer">
                          {String(karte.nummer).padStart(2, "0")}
                        </span>
                        <span className="album__name">{karte.name}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
          <p className="ehren__leise">
            Gefüllt aus den FamilieParty-Partien.{" "}
            <Link className="ehren__link" href="/verlauf" data-album-chronik>
              Zur Chronik
            </Link>
          </p>
        </section>

        <section className="ehren__block" aria-label="Rekordbuch" data-ehren-rekorde>
          <h2 className="ehren__titel">Rekordbuch</h2>
          {gruppen.length === 0 ? (
            <p className="ehren__leer" data-ehren-rekorde-leer>
              Noch keine Bestwerte. Eine beendete Partie FamilieParty oder Activity trägt sie hier ein.
            </p>
          ) : (
            gruppen.map((gruppe) => (
              <div key={gruppe.metric} className="ehren__gruppe" data-ehren-rekord-gruppe={gruppe.metric}>
                <h3 className="ehren__gruppe-titel">{gruppe.name}</h3>
                <ul className="ehren__liste">
                  {gruppe.rows.map((row) => (
                    <li
                      key={row.id}
                      className="ehren__zeile"
                      data-ehren-rekord-person={row.personId}
                      data-ehren-rekord-wert={row.value}
                    >
                      <span className="ehren__name">{row.personName}</span>
                      <span className="ehren__wert">
                        {rekordWert(row.value, row.unit)} · {tag(row.achievedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>
      </div>
    </DetailPage>
  );
}
