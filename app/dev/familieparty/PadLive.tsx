"use client";

import FamiliePartyPad from "@/components/familieparty/FamiliePartyPad";
import { useRoom } from "@/components/spiele/useRoom";
import { familiepartyTvZollAction } from "@/lib/gameActions";
import type { PublicRoom } from "@/lib/games/engine";

/**
 * Nur für den Testzugang: dasselbe Handy wie im Betrieb, aber mit
 * Live-Aktualisierung. Ohne sie bleibt die Seite stehen und zeigt nie
 * den Würfelknopf der nächsten Person.
 */
export default function PadLive({
  code,
  initial,
  meId,
  handAction,
  buyAction,
  useItemAction,
}: {
  code: string;
  initial: PublicRoom;
  meId: string;
  handAction: (input: {
    code: string;
    cardId: string;
    targetId: string | null;
  }) => Promise<{ ok: boolean; error?: string }>;
  buyAction?: (formData: FormData) => void | Promise<void>;
  useItemAction?: (formData: FormData) => void | Promise<void>;
}) {
  const room = useRoom(code, "play", initial);
  return (
    <FamiliePartyPad
      room={room}
      meId={meId}
      isHost
      code={code}
      zollAction={familiepartyTvZollAction}
      handAction={handAction}
      duellPing={false}
      buyAction={buyAction}
      useItemAction={useItemAction}
    />
  );
}
