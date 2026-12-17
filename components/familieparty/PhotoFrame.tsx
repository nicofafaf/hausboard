import type { CSSProperties } from "react";
import type { FamilyMinigameImage, FamilyMinigameTvImage } from "@/lib/familieparty/minigames/types";

type Bild = FamilyMinigameImage | FamilyMinigameTvImage;

/**
 * Bildrahmen für TV und Handy (Welle J).
 *
 * Zeigt ein Foto oder ein eigenes Kartenmotiv. Nach der Auflösung zoomt der
 * Rahmen an der Trefferstelle hinein und setzt dort eine sichtbare Marke.
 * Der Zoom nutzt den Fokuspunkt als Ursprung, damit die Marke an derselben
 * Stelle bleibt.
 */
export default function PhotoFrame({ image, variant }: { image: Bild; variant: "tv" | "pad" }) {
  const zoom = image.zoom;
  const marker = image.marker;
  const motif = "motif" in image && image.motif === true;
  const style = zoom
    ? ({
        "--fp-zoom": String(zoom.scale),
        "--fp-zoom-x": `${zoom.x}%`,
        "--fp-zoom-y": `${zoom.y}%`,
      } as CSSProperties)
    : undefined;
  // Steht die Marke rechts, sitzt die Beschriftung links von ihr – so bleibt
  // der Text immer innerhalb des Bildes.
  const seite = marker && marker.x > 45 ? " is-rechts" : "";
  return (
    <div
      className={`fp-photo${zoom ? " fp-photo--zoomed" : ""}${motif ? " fp-photo--motif" : ""}${
        variant === "pad" ? " fp-photo--pad" : ""
      }`}
      style={style}
    >
      <img src={image.src} alt={image.alt} loading={variant === "pad" ? "lazy" : undefined} />
      {marker ? (
        <span
          className={`fp-photo__marker${seite}`}
          style={{ left: `${marker.x}%`, top: `${marker.y}%` }}
        >
          <i aria-hidden />
          <b>{marker.label}</b>
        </span>
      ) : null}
    </div>
  );
}
