import DetailPage from "@/components/shell/DetailPage";
import Haus3dPhone from "@/components/haus3d/Haus3dPhone";
import { canSeeTasks } from "@/lib/access";
import { requirePerson } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildHaus3dView } from "@/lib/haus3d/model";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { readTvOnline } from "@/lib/tv/presenceStore";
import { serverS } from "@/lib/i18n/seite";
import "./haus3d.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus 3D · HausBoard" };

/**
 * Haus 3D: das Haus als ruhig animiertes Modell mit vier Ebenen, Räumen und
 * Geräten. Die Zustände kommen aus demselben Snapshot wie /haus; wer darf,
 * sieht auch die Zahlen privater Räume. Der TV-Status kommt aus der echten
 * TV-Sitzung (letzter Kontakt jünger als eine Minute).
 */
export default async function Haus3dPage() {
  const { s } = await serverS();
  const viewer = await requirePerson();
  const dayKey = todayKey();
  await settlePendingCompletions();
  const snapshot = await loadSnapshot(dayKey);
  const canWork = canSeeTasks(viewer);
  const tvOn = await readTvOnline();
  const view = buildHaus3dView(snapshot, {
    viewerId: canWork ? viewer.personId : "",
    tvOn,
  });

  return (
    <DetailPage
      title="Haus 3D"
      icon="house3d"
      context={<p className="stage__day">{s("{n} offen", { n: view.openCount })}</p>}
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/haus", label: s("Haus") }}
    >
      <Haus3dPhone view={view} />
    </DetailPage>
  );
}
