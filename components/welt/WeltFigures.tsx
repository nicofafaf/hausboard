"use client";

/**
 * Die Bühne der Spielewelt: alle beigetretenen Personen als 3D-Figuren in
 * einer Reihe. Ohne WebGL, bei reduzierter Bewegung oder wenn ein Modell
 * scheitert, stehen dieselben Figuren als SVG-Porträts da – nie ein leerer
 * Kasten. Die Namen bleiben als eigene Zeile unter der Bühne lesbar.
 */
import { Icon } from "@/components/ui/hb";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";

export interface WeltFigurePlayer {
  id: string;
  name: string;
  avatarSeed: string | null;
  ready: boolean;
  presence: "da" | "kurz-weg" | "weg";
}

export default function WeltFigures({ players }: { players: WeltFigurePlayer[] }) {
  return (
    <div className="welt-figures" data-figures={players.length}>
      <Avatar3dStage
        className="welt-figures__stage"
        label={`${players.length} ${
          players.length === 1 ? "Figur" : "Figuren"
        } auf der Bühne`}
        layout="row"
        figures={players.map((player, index) => ({
          id: player.id,
          seed: player.avatarSeed ?? "",
          clip: player.ready ? "cheer" : "idle",
          place: index,
        }))}
        fallback={
          <ul className="welt-figures__fallback" aria-hidden>
            {players.map((player) => (
              <li key={player.id}>
                <AvatarPortrait seed={player.avatarSeed} className="welt-figures__portrait" />
              </li>
            ))}
          </ul>
        }
      />

      <ol className="welt-figures__names" aria-label="Wer auf der Bühne steht">
        {players.map((player) => (
          <li
            key={player.id}
            className={[
              "welt-figures__name",
              player.ready ? "is-ready" : "",
              player.presence === "weg" ? "is-away" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <span className="welt-figures__label">{player.name}</span>
            <span className="welt-figures__state">
              {player.presence === "weg" ? "weg" : player.ready ? "bereit" : "wartet"}
              <span aria-hidden>
                <Icon name={player.presence === "weg" ? "minus" : player.ready ? "check" : "clock"} size={16} />
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
