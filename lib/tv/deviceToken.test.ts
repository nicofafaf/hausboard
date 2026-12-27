import { describe, expect, it } from "vitest";
import { canSeeTv, isAdmin, isHousehold, TV_SESSION_MS } from "../access";
import {
  ANONYMOUS_TV_ID,
  TV_COOKIE,
  TV_COOKIE_MAX_AGE,
  TV_COOKIE_OPTIONS,
  anonymousTvViewer,
  tvViewerFor,
} from "./deviceToken";

const DAY = 24 * 60 * 60 * 1000;

function session(overrides: Partial<Parameters<typeof tvViewerFor>[0]> = {}) {
  return {
    id: "s1",
    role: "TV",
    personId: null,
    expiresAt: new Date(Date.now() + TV_SESSION_MS),
    ...overrides,
  };
}

describe("TV-Geräte-Token", () => {
  it("gilt 180 Tage und liegt in einem httpOnly-Cookie", () => {
    expect(TV_COOKIE).toBe("hausboard_tv");
    expect(TV_COOKIE_MAX_AGE).toBe(180 * 24 * 60 * 60);
    expect(TV_COOKIE_OPTIONS).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("ergibt einen TV-Viewer ohne Rechte aus dem Haushalt", () => {
    const viewer = tvViewerFor(session());
    expect(viewer).not.toBeNull();
    expect(viewer?.role).toBe("TV");
    expect(canSeeTv(viewer)).toBe(true);
    expect(isAdmin(viewer)).toBe(false);
    expect(isHousehold(viewer)).toBe(false);
  });

  it("verfällt nach Ablauf der 180 Tage", () => {
    const viewer = tvViewerFor(session({ expiresAt: new Date(Date.now() - DAY) }));
    expect(viewer).toBeNull();
  });

  it("akzeptiert nur die Rolle TV und nur ohne Person", () => {
    expect(tvViewerFor(session({ role: "ADMIN" }))).toBeNull();
    expect(tvViewerFor(session({ role: "FAMILY", personId: "nico" }))).toBeNull();
  });

  it("gibt einem Browser ohne Anmeldung einen reinen TV-Zugang", () => {
    const viewer = anonymousTvViewer();
    expect(viewer.personId).toBe(ANONYMOUS_TV_ID);
    expect(viewer.role).toBe("TV");
    expect(canSeeTv(viewer)).toBe(true);
    expect(isAdmin(viewer)).toBe(false);
    expect(isHousehold(viewer)).toBe(false);
  });
});
