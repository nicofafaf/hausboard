const res = await fetch("https://hausnsu.de/api/tv/haushalt", { cache: "no-store" });
const etag = res.headers.get("etag");
console.log("start", etag, "loads", res.headers.get("x-hb-loads"));
for (let i = 0; i < 24; i++) {
  await new Promise((r) => setTimeout(r, 10000));
  const r = await fetch("https://hausnsu.de/api/tv/haushalt", { cache: "no-store" });
  const body = await r.json();
  const stage = body.view?.stage?.map((c) => c.name).join(",");
  console.log(i, r.headers.get("etag"), "loads", r.headers.get("x-hb-loads"), "stage", stage);
  if (stage === "Nico,Selina,Lukas") { console.log("AO_LIVE"); break; }
}
