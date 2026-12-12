import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SUBJECT, ensureKeys, type StoredKey } from "./keys";

const stored: StoredKey = {
  publicKey: "pub-alt",
  privateKey: "priv-alt",
  subject: DEFAULT_SUBJECT,
};

describe("VAPID-Schlüssel", () => {
  it("nimmt den gespeicherten Schlüssel und erzeugt keinen zweiten", async () => {
    const find = vi.fn().mockResolvedValue(stored);
    const create = vi.fn();
    const generate = vi.fn();

    const key = await ensureKeys({ find, create }, generate);

    expect(key).toEqual(stored);
    expect(generate).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it("erzeugt beim ersten Start genau ein Paar", async () => {
    const find = vi.fn().mockResolvedValue(null);
    const create = vi.fn(async (key: StoredKey) => key);
    const generate = vi.fn(() => ({ publicKey: "pub-neu", privateKey: "priv-neu" }));

    const key = await ensureKeys({ find, create }, generate);

    expect(generate).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(key).toEqual({ publicKey: "pub-neu", privateKey: "priv-neu", subject: DEFAULT_SUBJECT });
  });

  it("liest erneut, wenn ein zweiter Prozess zuerst schreibt", async () => {
    const find = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(stored);
    const create = vi.fn().mockRejectedValue(new Error("Unique"));
    const generate = vi.fn(() => ({ publicKey: "pub-neu", privateKey: "priv-neu" }));

    const key = await ensureKeys({ find, create }, generate);

    expect(key).toEqual(stored);
    expect(find).toHaveBeenCalledTimes(2);
  });

  it("meldet einen Fehler, wenn nichts gespeichert werden kann", async () => {
    const find = vi.fn().mockResolvedValue(null);
    const create = vi.fn().mockRejectedValue(new Error("Unique"));

    await expect(
      ensureKeys({ find, create }, () => ({ publicKey: "a", privateKey: "b" })),
    ).rejects.toThrow(/nicht gespeichert/);
  });
});
