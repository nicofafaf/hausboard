import { describe, expect, it } from "vitest";
import {
  closeSofort,
  getSofort,
  inputSofort,
  joinSofort,
  openSofort,
  publicSofort,
  startSofort,
} from "./sofort";

const T = 1_800_000_000_000;
const A = { id: "p:anna", name: "Anna", guest: false };
const B = { id: "p:bert", name: "Bert", guest: false };

describe("Sofortspiel ohne Partie", () => {
  it("öffnet, nimmt Handys auf und wertet einen Durchgang aus", () => {
    const opened = openSofort("karte-04-neckarturm-wie-weit", T, () => 0.5);
    const code = opened.room.code;
    joinSofort(code, A, T + 10);
    joinSofort(code, B, T + 20);
    expect(publicSofort(getSofort(code, T + 30)!, "tv", null, T + 30).players).toHaveLength(2);

    const started = startSofort(code, opened.token, T + 100, () => 0.5);
    expect(started.run?.gameId).toBe("karte-04-neckarturm-wie-weit");
    expect(publicSofort(started, "tv", null, T + 200).status).toBe("countdown");

    const state = started.run!.state as { targetMeters: number };
    expect(() => inputSofort(code, A.id, { kind: "estimate", value: state.targetMeters }, T + 300)).toThrow(
      /nicht offen/i,
    );

    inputSofort(code, A.id, { kind: "estimate", value: state.targetMeters }, started.run!.countdownEndsAt + 100);
    inputSofort(code, B.id, { kind: "estimate", value: 2_000 }, started.run!.countdownEndsAt + 200);

    const result = publicSofort(getSofort(code, started.run!.endsAt)!, "tv", null, started.run!.endsAt)!;
    expect(result.status).toBe("result");
    expect(result.result?.winnerNames).toEqual(["Anna"]);
    expect(result.result?.rows[0].playerId).toBe(A.id);
    expect(result.result?.solution).toBeTruthy();

    const phoneResult = publicSofort(getSofort(code, started.run!.endsAt)!, "play", B.id, started.run!.endsAt)!;
    expect(phoneResult.phone).toBeNull();
    expect(phoneResult.result?.winnerNames).toEqual(["Anna"]);
    expect(phoneResult.result?.solution).toBeNull();
  });

  it("lässt nur den TV starten und schließt den Raum ohne Verlauf", () => {
    const opened = openSofort("karte-09-deutschhof-was-passt-nicht", T, () => 0.2);
    const code = opened.room.code;
    joinSofort(code, A, T + 10);
    joinSofort(code, B, T + 15);
    expect(() => startSofort(code, "falsch", T + 20)).toThrow(/TV/);
    startSofort(code, opened.token, T + 20, () => 0.5);
    expect(() => joinSofort(code, { id: "p:cleo", name: "Cleo", guest: false }, T + 30)).toThrow(/läuft schon/);
    closeSofort(code, opened.token);
    expect(getSofort(code, T + 40)).toBeNull();
  });
});
