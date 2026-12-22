import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import InstallHint from "@/components/ui/InstallHint";
import { requireHouseholdPage } from "@/lib/auth";
import { logoutAction } from "@/lib/authActions";
import { mehrLinks } from "@/lib/shell/mehr";
import { navFor } from "@/lib/shell/nav";
import "./mehr.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Mehr · HausBoard" };

/** Mehr: Konto, Installation, Gäste und Abmelden – nur was es wirklich gibt. */
export default async function MehrPage() {
  const viewer = await requireHouseholdPage();
  const links = mehrLinks(viewer.role);

  return (
    <DetailPage
      title="Mehr"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={navFor(viewer.role)}
      activeHref="/mehr"
      back={{ href: "/" }}
    >
      <section className="mehr" aria-labelledby="mehr-links-title">
        <h1 className="mehr__title" id="mehr-links-title">
          Mehr
        </h1>
        <ul className="mehr__list">
          {links.map((link) => (
            <li key={link.href}>
              <Link className="mehr__link" href={link.href}>
                <span className="mehr__label">{link.label}</span>
                <span className="mehr__hint">{link.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mehr__section" aria-labelledby="mehr-install-title">
        <h2 className="mehr__subtitle" id="mehr-install-title">
          Installation
        </h2>
        <p className="mehr__hint">
          Im Browser-Menü „Installieren“ oder „Zum Home-Bildschirm“ wählen. Wenn der Browser
          es anbietet, erscheint hier der Installationsknopf.
        </p>
        <InstallHint inline />
      </section>

      <section className="mehr__section" aria-labelledby="mehr-logout-title">
        <h2 className="mehr__subtitle" id="mehr-logout-title">
          Abmelden
        </h2>
        <form action={logoutAction} className="mehr__logout">
          <button type="submit" className="btn">
            Abmelden
          </button>
        </form>
      </section>
    </DetailPage>
  );
}
