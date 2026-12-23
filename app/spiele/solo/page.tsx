import Link from "next/link";
import MemoryGame from "@/components/spiele/MemoryGame";
import Welcome from "@/components/ui/Welcome";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Memory · HausBoard" };

export default async function SoloGamePage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Solo · Memory</p>
        <h1 className="hero__title">Kurz gespielt</h1>
        <p className="hero__meta">
          Ein kleines Memory für zwischendurch. Ohne Punkte, ohne Verlauf – auch für Gäste.
        </p>
      </section>

      <MemoryGame />

      <p className="panel__hint">
        <SekundaerKnopf href="/bereich/spiele"><Icon name="gamepad" size={18} /> Zurück zum Spiele-Hub</SekundaerKnopf>
      </p>
    </div>
  );
}
