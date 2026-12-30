import { describe, expect, it } from "vitest";
import { listenerCounts, publishBuehne, publishChange, subscribe, subscribeBuehne } from "./events";
import { GET as eventsGET } from "../app/api/events/route";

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

describe("SSE-Strom /api/events: Aufräumen ohne Leck", () => {
  const lese = async (reader: ReadableStreamDefaultReader<Uint8Array>) => {
    const { value } = await reader.read();
    return new TextDecoder().decode(value);
  };

  it("meldet Zuhörer beim Schließen des Streams wieder ab", async () => {
    const vorher = listenerCounts();
    const controller = new AbortController();
    const res = await eventsGET(new Request("http://test.local/api/events", { signal: controller.signal }));
    const reader = res.body!.getReader();
    expect(await lese(reader)).toContain('"type":"hello"');
    expect(listenerCounts().buehne).toBe(vorher.buehne + 1);
    await reader.cancel();
    expect(listenerCounts().buehne).toBe(vorher.buehne);
    expect(listenerCounts().change).toBe(vorher.change);
  });

  it("meldet Zuhörer ab, wenn der Client die Anfrage abbricht (request.signal)", async () => {
    const vorher = listenerCounts();
    const controller = new AbortController();
    const res = await eventsGET(new Request("http://test.local/api/events", { signal: controller.signal }));
    const reader = res.body!.getReader();
    await lese(reader);
    expect(listenerCounts().buehne).toBe(vorher.buehne + 1);
    controller.abort();
    expect(listenerCounts().buehne).toBe(vorher.buehne);
    expect(listenerCounts().change).toBe(vorher.change);
    await reader.cancel().catch(() => undefined);
    // Doppeltes Aufräumen ändert nichts.
    expect(listenerCounts().buehne).toBe(vorher.buehne);
  });

  it("ein abgebrochener Strom bekommt keine Signale mehr und wirft nicht", async () => {
    const vorher = listenerCounts();
    const controller = new AbortController();
    const res = await eventsGET(new Request("http://test.local/api/events", { signal: controller.signal }));
    const reader = res.body!.getReader();
    await lese(reader);
    controller.abort();
    expect(() => publishBuehne()).not.toThrow();
    expect(listenerCounts().buehne).toBe(vorher.buehne);
    await reader.cancel().catch(() => undefined);
  });

  it("zwei offene Ströme halten zwei Zuhörer, nach dem Schließen null", async () => {
    const vorher = listenerCounts();
    const a = new AbortController();
    const b = new AbortController();
    const ra = (await eventsGET(new Request("http://test.local/api/events", { signal: a.signal }))).body!.getReader();
    const rb = (await eventsGET(new Request("http://test.local/api/events", { signal: b.signal }))).body!.getReader();
    await lese(ra);
    await lese(rb);
    expect(listenerCounts().buehne).toBe(vorher.buehne + 2);
    a.abort();
    b.abort();
    expect(listenerCounts().buehne).toBe(vorher.buehne);
    expect(listenerCounts().change).toBe(vorher.change);
    await ra.cancel().catch(() => undefined);
    await rb.cancel().catch(() => undefined);
  });
});
