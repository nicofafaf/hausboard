import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import InstallHint from "@/components/ui/InstallHint";
import { BrandLockup } from "@/components/brand";
import { Icon, Karte, SekundaerKnopf } from "@/components/ui/hb";
import { requireHouseholdPage } from "@/lib/auth";
import { logoutAction } from "@/lib/authActions";
import { mehrLinks } from "@/lib/shell/mehr";
import { navFor } from "@/lib/shell/nav";
import "./mehr.css";
import "../../handy-welle5.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mehr · HausBoard" };

/** Mehr: zwei ruhige Spalten – links die Wege, rechts Installation und Abmelden. */
export default async function MehrPage() {
  const viewer = await requireHouseholdPage();
  const links = mehrLinks(viewer.role);

  return (
    <DetailPage
      title="Mehr"
      icon="grid"
      context={<p className="stage__day">{viewer.name}</p>}
      nav={navFor(viewer.role)}
      activeHref="/mehr"
      back={{ href: "/" }}
    >
      <div className="mehr">
        <section className="mehr__col" aria-label="Wege">
          <ul className="mehr__list">
            {links.map((link) => (
              <li key={link.href}>
                <Karte as="article" className="mehr__item">
                  <Link className="mehr__link" href={link.href}>
                    <span className="mehr__linkbody">
                      <span className="mehr__label">{link.label}</span>
                      <span className="mehr__hint">{link.hint}</span>
                    </span>
                    <Icon name={link.icon} size={22} />
                  </Link>
                </Karte>
              </li>
            ))}
          </ul>
        </section>

        <div className="mehr__col">
          <Karte as="section" aria-labelledby="mehr-install-title">
            <h2 className="mehr__subtitle" id="mehr-install-title">
              Installation
            </h2>
            <p className="mehr__hint">
              Im Browser-Menü „Installieren“ oder „Zum Home-Bildschirm“ wählen.
            </p>
            <InstallHint inline />
          </Karte>

          <Karte as="section" aria-labelledby="mehr-logout-title">
            <h2 className="mehr__subtitle" id="mehr-logout-title">
              Abmelden
            </h2>
            <form action={logoutAction} className="mehr__logout">
              <SekundaerKnopf type="submit" className="mehr__btn">
                Abmelden
              </SekundaerKnopf>
            </form>
          </Karte>
        </div>
        <footer className="mehr__footer" aria-label="Marke">
          <BrandLockup markSize={30} wordHeight={21} wordVariant="light" />
          <p className="mehr__footertext">HausBoard · Ein ruhiger Ort für euer Zuhause.</p>
        </footer>
      </div>
    </DetailPage>
  );
}
