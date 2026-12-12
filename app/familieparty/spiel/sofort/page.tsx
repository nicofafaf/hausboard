import SofortTv from "@/components/familieparty/sofort/SofortTv";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sofortspiel · FamilieParty" };

/** Ein Durchgang ohne Partie: am TV wählen, am Handy beitreten. */
export default function SofortTvPage() {
  return <SofortTv />;
}
