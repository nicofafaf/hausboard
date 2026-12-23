import DetailPage from "@/components/shell/DetailPage";
import { ADMIN_NAV } from "@/lib/shell/nav";
import { requireAdminPage } from "@/lib/auth";
import Styleguide from "./Styleguide";
import "./styleguide.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Styleguide · HausBoard" };

/** Schaufenster der Design-Bibel. Nur Admin; alles andere wird umgeleitet. */
export default async function StyleguidePage() {
  await requireAdminPage();

  return (
    <DetailPage
      title="Styleguide"
      icon="grid"
      context={<p className="stage__day">Design-Bibel · nur Admin</p>}
      nav={ADMIN_NAV}
      activeHref="/dev/styleguide"
      back={{ href: "/verwaltung" }}
    >
      <Styleguide />
    </DetailPage>
  );
}
