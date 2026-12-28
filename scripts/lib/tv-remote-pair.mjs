/**
 * Koppelt ein Handy mit der Fernbedienung über die echten Seiten:
 * TV öffnet /tv/koppeln und zeigt einen Runden-Code, das Handy gibt ihn auf
 * /fernbedienung ein (oder öffnet die Seite mit ?code=…). Danach landet es
 * auf /fernbedienung/steuern und trägt das Fernbedienungs-Cookie.
 */
export async function pairRemote(browser, base, { adminState, tvState }) {
  const tvCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: tvState,
  });
  const tvPage = await tvCtx.newPage();
  await tvPage.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tvPage.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  const code = (await tvPage.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);

  const phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: adminState,
  });
  await phoneCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der Zustand lokal.
    }
  });
  const phone = await phoneCtx.newPage();
  await phone.goto(`${base}/fernbedienung?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await phone.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
  await phone.waitForSelector("[data-tvrc]", { timeout: 30000 });
  await phone.waitForTimeout(600);
  return { code, tvCtx, phoneCtx, phone };
}
