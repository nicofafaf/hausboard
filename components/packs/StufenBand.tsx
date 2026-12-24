import { Icon, type IconName } from "@/components/ui/hb";
import { PACK_TIERS, type PackTier } from "@/lib/packs/tiers";

const TIER_ICON: Record<PackTier, IconName> = {
  bronze: "box",
  silber: "star",
  gold: "trophy",
  prisma: "key",
};

/**
 * Stufenband im gleichen Stil wie die Karten: jede Stufe trägt ihr Symbol,
 * eine leere Stufe zeigt ein Schloss und bleibt klar als gesperrt lesbar.
 */
export default function StufenBand({
  counts,
  active,
}: {
  counts: Record<PackTier, number>;
  active?: string | null;
}) {
  return (
    <ul className="stufenband" aria-label="Stufenband">
      {PACK_TIERS.map((tier) => {
        const locked = (counts[tier.id] ?? 0) === 0;
        return (
          <li
            key={tier.id}
            className={`stufenband__item${active === tier.id ? " is-active" : ""}${locked ? " is-locked" : ""}`}
            data-tier={tier.id}
            data-locked={locked ? "true" : "false"}
          >
            <Icon name={locked ? "lock" : TIER_ICON[tier.id]} size={18} />
            <span>
              {tier.mark} {tier.name}
              <br />
              {locked ? "Gesperrt · noch keine Karte" : `${counts[tier.id]} Karten`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
