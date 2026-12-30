/** Ruhiges Skelett für /tv: kein Spinner, nur ruhige Flächen. */
export default function TvDiashowSkeleton() {
  return (
    <main className="tvd" data-tvh-skeleton aria-label="HausBoard lädt">
      <header className="tvd__kopf">
        <p className="tvd__marke">HausBoard</p>
      </header>
      <div className="tvd__buehne">
        <section className="tvd__folie is-active">
          <div className="tvd__spalten" aria-hidden="true">
            {[0, 1, 2].map((column) => (
              <div key={column} className="tvd__spalte">
                <div style={{ height: 30, width: "55%", background: "rgba(242,239,233,0.14)", borderRadius: 4 }} />
                <div style={{ height: 12 }} />
                {[0, 1, 2].map((row) => (
                  <div key={row} style={{ marginBottom: 14 }}>
                    <div style={{ height: 22, width: `${90 - row * 14}%`, background: "rgba(242,239,233,0.08)", borderRadius: 4 }} />
                    <div style={{ height: 8 }} />
                    <div style={{ height: 16, width: "45%", background: "rgba(154,163,173,0.18)", borderRadius: 4 }} />
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="tvd__leer" style={{ marginTop: 24 }}>
            Bild wird geladen.
          </p>
        </section>
      </div>
    </main>
  );
}
