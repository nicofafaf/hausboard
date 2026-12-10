import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/qr/route";

describe("QR-Matrix", () => {
  it("liefert eine quadratische Matrix für eine Beitrittsadresse", async () => {
    const response = await GET(
      new Request(
        "http://localhost/api/qr?format=json&text=https%3A%2F%2Fexample.test%2Fspiele%2Fbeitreten%3Fcode%3D1234",
      ),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { size: number; modules: number[] };
    expect(data.size).toBeGreaterThan(0);
    expect(data.modules).toHaveLength(data.size * data.size);
    expect(data.modules.every((value) => value === 0 || value === 1)).toBe(true);
  });

  it("weist leeren Inhalt ab", async () => {
    const response = await GET(new Request("http://localhost/api/qr?format=json&text="));
    expect(response.status).toBe(400);
  });
});
