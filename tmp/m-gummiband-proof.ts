import { prisma } from "../lib/db";
import { createRoom, joinRoom, startRoom } from "../lib/games/engine";
import type { FamiliePartyRoom } from "../lib/games/types";
import { CITY_FIELDS } from "../lib/familieparty/board";
import { applyFamiliePartyField } from "../lib/familieparty/logic";
import { recordGummibandAudit } from "../lib/familieparty/gummiband-audit";

const T = 1_800_000_000_000;
const nico = { id: "p:nico", name: "Nico", guest: false };
const selina = { id: "p:selina", name: "Selina", guest: false };
const lukas = { id: "p:lukas", name: "Lukas", guest: false };

function room(): FamiliePartyRoom {
  let next = createRoom("familieparty", nico, "8098", T, {
    maxPlayers: 4,
    familieparty: { durationMin: 15 },
  });
  next = joinRoom(next, selina, T + 1) as FamiliePartyRoom;
  next = joinRoom(next, lukas, T + 2) as FamiliePartyRoom;
  return startRoom(next, nico.id, T + 3) as FamiliePartyRoom;
}

function aufTalerfeld(next: FamiliePartyRoom, coins: number): FamiliePartyRoom {
  const feld = CITY_FIELDS.find((entry) => entry.effect === "taler");
  if (!feld) throw new Error("Kein Talerfeld");
  next.turnIndex = 0;
  next.round = 1;
  next.phase = "feld";
  next.turnEndsAt = 0;
  next.nextAt = null;
  next.positions[nico.id] = feld.id;
  next.coins[nico.id] = coins;
  next.coins[selina.id] = 10;
  next.coins[lukas.id] = 10;
  return next;
}

async function main() {
  const hinten = aufTalerfeld(room(), 6);
  const hintenFeld = applyFamiliePartyField(hinten, nico.id, T + 10);
  await recordGummibandAudit({
    room: hinten,
    playerId: nico.id,
    source: "feld",
    gummiband: hintenFeld.gummiband!,
    coinsBefore: hinten.coins[nico.id] - hintenFeld.coinDelta,
    coinsAfter: hinten.coins[nico.id],
  });

  const vorn = aufTalerfeld(room(), 10);
  const vornFeld = applyFamiliePartyField(vorn, nico.id, T + 10);
  await recordGummibandAudit({
    room: vorn,
    playerId: nico.id,
    source: "feld",
    gummiband: vornFeld.gummiband!,
    coinsBefore: vorn.coins[nico.id] - vornFeld.coinDelta,
    coinsAfter: vorn.coins[nico.id],
  });

  const rows = await prisma.familiePartyGummibandAudit.findMany({
    orderBy: { createdAt: "desc" },
    take: 4,
  });
  console.log(JSON.stringify(rows, null, 2));
  await prisma.$disconnect();
}

void main();
