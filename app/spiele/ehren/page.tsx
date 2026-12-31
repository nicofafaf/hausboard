import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { AREA_NAV, GUEST_NAV } from "@/lib/shell/nav";
import { ladeRekordbuch, rekordWert, type RekordbuchZeile } from "@/lib/spiele/rekorde";
import "./ehren.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rekordbuch · HausBoard" };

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

/**
 * Rekordbuch am Handy: Bestwerte je Person und Kernwert mit Datum, ruhig
 * gruppiert. Nur Haushaltspersonen, Gäste nie. Grundlage ist die dauerhafte
 * Ablage (`GameRecord`), gespeist aus beendeten Partien FamilieParty und
 * Activity.
 */
export default async function EhrenPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const guest = viewer.kind === "guest" || (viewer.kind === "family" && viewer.role === "GUEST");

  let rekorde: RekordbuchZeile[] = [];
  try {
    rekorde = await ladeRekordbuch();
  } catch {
    // Ohne Ablage bleibt die Seite ruhig leer.
  }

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
      title="Rekordbuch"
      icon="trophy"
      context={<p className="stage__day">Bestwerte je Person</p>}
      nav={guest ? GUEST_NAV : AREA_NAV}
      activeHref="/bereich/spiele"
      back={{ href: "/verlauf", label: "Verlauf" }}
    >
      <div className="ehren" data-ehren-root>
        <p className="ehren__leise">
          Bestwerte aus FamilieParty und Activity. Nur Haushaltspersonen, mit Datum.
        </p>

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
