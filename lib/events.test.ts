import { describe, expect, it } from "vitest";
import { publishBuehne, publishChange, subscribe, subscribeBuehne } from "./events";

describe("Ereignisbus: Bühnen-Signal getrennt von Änderungen", () => {
  it("schickt das Bühnen-Signal nur an Bühnen-Zuhörer, nicht an change-Zuhörer", () => {
    const change: number[] = [];
    const buehne: number[] = [];
    const ausChange = subscribe(() => change.push(1));
    const ausBuehne = subscribeBuehne(() => buehne.push(1));
    publishBuehne();
    expect(buehne).toHaveLength(1);
    expect(change).toHaveLength(0);
    ausChange();
    ausBuehne();
  });

  it("schickt change nur an change-Zuhörer, nicht an Bühnen-Zuhörer", () => {
    const change: number[] = [];
    const buehne: number[] = [];
    const ausChange = subscribe(() => change.push(1));
    const ausBuehne = subscribeBuehne(() => buehne.push(1));
    publishChange();
    expect(change).toHaveLength(1);
    expect(buehne).toHaveLength(0);
    ausChange();
    ausBuehne();
  });

  it("meldet nach dem Abmelden nicht mehr", () => {
    const buehne: number[] = [];
    const aus = subscribeBuehne(() => buehne.push(1));
    publishBuehne();
    aus();
    publishBuehne();
    expect(buehne).toHaveLength(1);
  });

  it("ein werfender Zuhörer hält den nächsten nicht auf", () => {
    const buehne: number[] = [];
    const ausBoese = subscribeBuehne(() => {
      throw new Error("kaputt");
    });
    const ausGut = subscribeBuehne(() => buehne.push(1));
    expect(() => publishBuehne()).not.toThrow();
    expect(buehne).toHaveLength(1);
    ausBoese();
    ausGut();
  });
});
