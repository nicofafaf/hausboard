import type { Metadata } from "next";
import TvGate from "@/components/tv/TvGate";
import TvPagePresence from "@/components/tv/TvPagePresence";
import TvRemoteBridge from "@/components/tv/TvRemoteBridge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verbinden · HausBoard" };

/**
 * Fernseher-Einstieg: nur Verbindungsseite mit Code und QR. Keine Kacheln,
 * keine Bereichsmenüs. Der Code bleibt beim Neuladen gleich und der QR-Code
 * bleibt auch dann sichtbar, wenn ein Handy verbunden ist.
 */
export default function EmpfangPage() {
  return (
    <>
      <TvPagePresence stage="start" title="Verbinden" hint="Code und QR" sync={false} />
      <TvGate stay passiv guestQr />
      <TvRemoteBridge />
    </>
  );
}
