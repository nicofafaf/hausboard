import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import JoinCodeForm from "@/components/spiele/JoinCodeForm";

describe("Code-Eingang", () => {
  it("hat ein sichtbares Feld und den Knopf Beitreten", () => {
    const html = renderToStaticMarkup(createElement(JoinCodeForm, { defaultCode: "1234" }));
    expect(html).toContain('action="/spiele/beitreten"');
    expect(html).toContain('name="code"');
    expect(html).toContain('aria-label="Code eingeben"');
    expect(html).toContain("Code eingeben");
    expect(html).toContain("Beitreten");
    expect(html).toContain('value="1234"');
  });
});
