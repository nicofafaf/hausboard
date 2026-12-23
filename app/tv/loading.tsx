import TvFace from "@/components/tv/TvFace";
import { Laden } from "@/components/ui/hb";

/** Ruhiger TV-Ladeplatzhalter im gemeinsamen Rahmen, Text ≥ 28 px. */
export default function TvLoading() {
  return (
    <main
      className="tvframe"
      aria-label="TV-Bühne lädt"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <TvFace topic="buehne" />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          width: "min(100%, 900px)",
          display: "grid",
          gap: 18,
        }}
      >
        <Laden label="Bild wird geladen …" />
        {[96, 140].map((height, index) => (
          <div
            key={index}
            aria-hidden="true"
            style={{
              height,
              borderRadius: 20,
              border: "1px solid rgba(242, 239, 233, 0.1)",
              background: "rgba(18, 22, 28, 0.68)",
            }}
          />
        ))}
      </div>
    </main>
  );
}
