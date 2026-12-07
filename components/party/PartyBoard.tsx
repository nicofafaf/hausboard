import { BOARD, SECTION_LABEL, SECTION_RANGES } from "@/lib/party/board";
import type { TileKind } from "@/lib/party/board";
import type { PartyView } from "@/lib/party/game";

const KIND_LABEL: Record<TileKind, string> = {
  muenze: "Münze",
  ereignis: "Ereignis",
  stern: "Stern",
  shop: "Shop",
  "minispiel-duell": "Minispiel-Duell",
  falle: "Falle",
  schleuse: "Schleuse",
  ruhe: "Ruhe",
  duell: "Duell",
  geist: "Geist",
  abkuerzung: "Abkürzung",
  sackgasse: "Sackgasse",
  kreuzung: "Kreuzung",
};

const KIND_GLYPH: Record<TileKind, string> = {
  muenze: "◎",
  ereignis: "?",
  stern: "★",
  shop: "⌂",
  "minispiel-duell": "VS",
  falle: "▲",
  schleuse: "≋",
  ruhe: "·",
  duell: "⚔",
  geist: "☻",
  abkuerzung: "»",
  sackgasse: "←",
  kreuzung: "✚",
};

function initials(name: string): string {
  return name.slice(0, 2);
}

/** Das Brett mit allen Figuren – dieselbe Ansicht für Handy und TV. */
export default function PartyBoard({ view, compact = false }: { view: PartyView; compact?: boolean }) {
  return (
    <div className={compact ? "partyboard is-compact" : "partyboard"}>
      {SECTION_RANGES.map((section) => (
        <section key={section.id} className={`partyboard__section partyboard__section--${section.id}`}>
          <h3 className="partyboard__title">{SECTION_LABEL[section.id]}</h3>
          <ol className="partyboard__row">
            {BOARD.slice(section.from, section.to + 1).map((tile) => {
              const seats = view.seats.filter((seat) => seat.position === tile.id);
              return (
                <li
                  key={tile.id}
                  className={[
                    "party-tile",
                    `party-tile--${tile.kind}`,
                    seats.some((seat) => seat.active) ? "is-active" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="party-tile__num">{tile.id + 1}</span>
                  <span className="party-tile__glyph" aria-hidden>
                    {KIND_GLYPH[tile.kind]}
                  </span>
                  <span className="party-tile__name">{tile.name}</span>
                  <span className="visually-hidden">{KIND_LABEL[tile.kind]}</span>
                  {tile.coins ? <span className="party-tile__coins">{tile.coins > 0 ? `+${tile.coins}` : tile.coins}</span> : null}
                  {seats.length > 0 ? (
                    <span className="party-tile__seats">
                      {seats.map((seat) => (
                        <span
                          key={seat.id}
                          className={seat.active ? "party-token is-active" : "party-token"}
                          title={seat.name}
                        >
                          {initials(seat.name)}
                          {seat.star ? <span className="party-token__star" aria-label="Stern">★</span> : null}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
