import { BOXES } from "./stages";
import { getActiveWeekPack, getTalerBalance, listWeekPacks } from "./store";

export async function loadShelf(weekKey: string) {
  const [packs, active, balance] = await Promise.all([
    listWeekPacks(weekKey),
    getActiveWeekPack(weekKey),
    getTalerBalance(),
  ]);
  const usedSlots = packs.reduce((sum, pack) => sum + Math.max(0, pack.revealedCount), 0);
  const freeSlots = Math.max(0, 7 - usedSlots);
  const weekCards = packs.flatMap((pack) =>
    pack.cards
      .filter((card) => card.drawIndex < pack.revealedCount)
      .map((card) => ({ ...card, boxId: pack.boxId })),
  );
  const byBox = new Map(packs.map((pack) => [pack.boxId, pack]));
  const boxes = BOXES.map((box) => {
    const pack = byBox.get(box.id) ?? null;
    const draws = pack ? pack.cards.length : box.id === "alltag" ? 7 : freeSlots;
    return {
      box,
      open: Boolean(pack),
      active: Boolean(pack?.active),
      full: Boolean(pack && pack.revealedCount >= pack.cards.length),
      locked: Boolean(pack?.lockedAt),
      revealed: pack?.revealedCount ?? 0,
      draws,
      pack,
    };
  });
  const firstHidden = active?.cards.find((card) => card.drawIndex >= active.revealedCount) ?? null;
  const firstCard = active?.cards[0] ?? null;
  const preview = (firstHidden ?? firstCard)?.recipe.name ?? null;
  const activeFull = Boolean(active && active.revealedCount >= active.cards.length);
  const multiPack = packs.filter((pack) => pack.revealedCount > 0).length > 1;
  return {
    boxes,
    active,
    balance,
    preview,
    weekCards,
    freeSlots,
    activeFull,
    multiPack,
    weekFull: freeSlots === 0,
  };
}
