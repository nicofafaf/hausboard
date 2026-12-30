import { describe, expect, it } from "vitest";
import { databaseUrlForDump } from "./storage";

describe("databaseUrlForDump", () => {
  it("entfernt den Prisma-Parameter schema für pg_dump", () => {
    expect(databaseUrlForDump("postgresql://u:p@db:5432/hausboard?schema=public")).toBe(
      "postgresql://u:p@db:5432/hausboard",
    );
  });

  it("entfernt auch die Prisma-Pool-Parameter connection_limit und pool_timeout", () => {
    expect(
      databaseUrlForDump(
        "postgresql://u:p@db:5432/hausboard?schema=public&connection_limit=10&pool_timeout=10",
      ),
    ).toBe("postgresql://u:p@db:5432/hausboard");
  });

  it("lässt Parameter stehen, die pg_dump kennt (sslmode)", () => {
    expect(databaseUrlForDump("postgresql://u:p@db:5432/hausboard?sslmode=require&schema=public")).toBe(
      "postgresql://u:p@db:5432/hausboard?sslmode=require",
    );
  });
});
