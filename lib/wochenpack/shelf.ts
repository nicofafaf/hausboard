import { BOXES } from "./stages";
import { getActiveWeekPack, getTalerBalance, listWeekPacks } from "./store";

export async function loadShelf(weekKey: string) {
  const [packs, active, balance] = await Promise.all([
    listWeekPacks(weekKey),
    getActiveWeekPack(weekKey),
    getTalerBalance(),
  ]);
  const byBox = new Map(packs.map((pack) => [pack.boxId, pack]));
  const boxes = BOXES.map((box) => {
    const pack = byBox.get(box.id) ?? null;
    return {
      box,
      open: Boolean(pack),
      active: Boolean(pack?.active),
      full: Boolean(pack && pack.revealedCount >= 7),
      locked: Boolean(pack?.lockedAt),
      revealed: pack?.revealedCount ?? 0,
      pack,
    };
  });
  const firstHidden = active?.cards.find((card) => card.drawIndex >= active.revealedCount) ?? null;
  const firstCard = active?.cards[0] ?? null;
  const preview = (firstHidden ?? firstCard)?.recipe.name ?? null;
  return { boxes, active, balance, preview, weekFull: active?.revealedCount === 7 };
}
