import DetailPage from "@/components/shell/DetailPage";
import { requirePerson } from "@/lib/auth";
import { getSetting } from "@/lib/repo";
import { guestInfoLines, GUEST_INFO_KEY, parseGuestInfo } from "@/lib/guest/info";
import { navFor } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus-Info · HausBoard" };

/** Ruhige Seite für Gäste: fünf Stichpunkte, sonst nichts. */
export default async function GuestInfoPage() {
  const viewer = await requirePerson();
  const info = parseGuestInfo(await getSetting(GUEST_INFO_KEY));
  const lines = guestInfoLines(info);

  return (
    <DetailPage
      title="Haus-Info"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={navFor(viewer.role)}
      activeHref="/gast-info"
      back={{ href: "/", label: viewer.role === "GUEST" ? "Start" : "Heute" }}
    >
      <section className="hero">
        <h1 className="hero__title">Haus-Info</h1>
      </section>

      {lines.length === 0 ? (
        <p className="empty">Noch nichts hinterlegt.</p>
      ) : (
        <section className="panel">
          <ul className="guest-info">
            {lines.map((line) => (
              <li key={line.label} className="guest-info__line">
                <span className="guest-info__label">{line.label}</span>
                <span className="guest-info__value">{line.value}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </DetailPage>
  );
}
