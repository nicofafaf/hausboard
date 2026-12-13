import type { ReactNode } from "react";

/**
 * Runde AZ: Wischseiten für /essen am Handy — ohne JavaScript.
 *
 * Die Seiten liegen nebeneinander in einer waagerechten Scroll-Fläche mit
 * Fangpunkten. Wischen und die Punkte funktionieren ohne JavaScript; ab
 * 700 px stehen alle Seiten einfach untereinander.
 */
export default function EssenPager({
  pages,
}: {
  pages: { label: string; content: ReactNode }[];
}) {
  return (
    <div className="esspager">
      <div className="esspager__track">
        {pages.map((page, index) => (
          <section
            className="esspager__pane"
            id={`essen-seite-${index + 1}`}
            key={page.label}
            aria-label={page.label}
          >
            {page.content}
          </section>
        ))}
      </div>
      {pages.length > 1 ? (
        <nav className="esspager__dots" aria-label="Essen: Seiten">
          {pages.map((page, index) => (
            <a
              key={page.label}
              className="esspager__dot"
              href={`#essen-seite-${index + 1}`}
              aria-label={page.label}
            >
              <span aria-hidden />
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
