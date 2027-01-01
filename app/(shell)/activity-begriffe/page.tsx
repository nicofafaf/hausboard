import type { Metadata } from "next";
import { forbidden } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import ActivityEigeneBegriffe from "@/components/activity/ActivityEigeneBegriffe";
import { requirePerson } from "@/lib/auth";
import { navFor } from "@/lib/shell/nav";
import { ladeEigeneBegriffe } from "@/lib/activity/eigene";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Activity-Begriffe · HausBoard" };

/**
 * W5 P2: Eigene Activity-Begriffe der Familie. Haushalt trägt ein,
 * nur der Admin löscht. Die Begriffe landen zusätzlich im Deck der Partie.
 */
export default async function ActivityBegriffePage() {
  const viewer = await requirePerson();
  if (viewer.role !== "ADMIN" && viewer.role !== "FAMILY") forbidden();
  const begriffe = await ladeEigeneBegriffe();

  return (
    <DetailPage title="Activity-Begriffe" nav={navFor(viewer.role)} activeHref="/activity-begriffe">
      <ActivityEigeneBegriffe
        begriffe={begriffe.map((eintrag) => ({
          id: eintrag.id,
          begriff: eintrag.begriff,
          createdByName: eintrag.createdByName,
        }))}
        istAdmin={viewer.role === "ADMIN"}
      />
    </DetailPage>
  );
}
