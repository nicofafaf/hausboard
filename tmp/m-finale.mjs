import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3007';const OUT='screenshots/runde-m';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
async function login(p,pin){await p.goto(BASE,{waitUntil:'domcontentloaded'});await sleep(1100);if(await p.getByRole('button',{name:'Ziffer 1',exact:true}).count()){for(const d of pin)await p.getByRole('button',{name:`Ziffer ${d}`,exact:true}).click();const go=p.getByRole('button',{name:'Code bestätigen',exact:true});if(await go.isEnabled().catch(()=>false))await go.click();await p.waitForURL(/neu=1/,{timeout:12000}).catch(()=>{});}}
const host=await browser.newPage({viewport:{width:1280,height:720}});await login(host,'28660');
await host.goto(`${BASE}/familieparty/spiel`,{waitUntil:'domcontentloaded'});await sleep(1200);
await host.getByRole('button',{name:/^Partie starten/}).first().click();await sleep(800);
await host.locator('button').filter({hasText:/^15 Min\.$/}).first().click();
await host.locator('button').filter({hasText:/^3$/}).first().click();
await host.getByRole('button',{name:'Weiter zu den Charakteren',exact:true}).click();await sleep(700);
await host.getByRole('button',{name:'Raum öffnen',exact:true}).click();
let code=null;for(let i=0;i<50&&!code;i++){await sleep(250);code=new URL(host.url()).searchParams.get('code');}
if(!code)throw new Error('no room');console.log('room',code);
const pads={};
for(const [pin,name] of [['08162','Selina'],['65878','Lukas'],['28660','Nico']]){const p=await browser.newPage({viewport:{width:390,height:844}});await login(p,pin);await p.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});pads[name]=p;}
const tv=await browser.newPage({viewport:{width:1280,height:720}});await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(1200);
await host.getByRole('button',{name:/^Partie starten/}).first().click();await sleep(1800);
async function state(){return fetch(`${BASE}/api/spiele/${code}/state?view=tv`,{signal:AbortSignal.timeout(10000)}).then(r=>r.json());}
async function wait(pred,timeout=30000){const until=Date.now()+timeout;while(Date.now()<until){const r=await state().catch(()=>null);if(r&&pred(r))return r;await sleep(150);}throw new Error('timeout');}
async function force(game){return fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'force',code,game})}).then(r=>r.json());}
async function short(){return fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'short',code})}).then(r=>r.json());}
async function advance(){return fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'advance',code})}).then(r=>r.json());}
async function answer02(room){const pad=pads.Nico;await pad.reload({waitUntil:'domcontentloaded'});const box=pad.locator('.fp-pad__task');await box.waitFor({state:'visible',timeout:15000});const text=await box.innerText();const val=text.match(/Suche die Zahl (\d+)/)?.[1];if(val)await box.locator('button').filter({hasText:new RegExp(`^${val}$`)}).first().click({force:true});}
async function answer05(){const pad=pads.Nico;await pad.reload({waitUntil:'domcontentloaded'});const box=pad.locator('.fp-pad__task');await box.waitFor({state:'visible',timeout:15000});await box.locator('button:visible').first().click({force:true});}
console.log('force02',await force('karte-02-zahlenjagd-campus'));await wait(r=>r.familieparty?.minigame?.status==='lauf',25000);await sleep(500);await answer02();await wait(r=>Boolean(r.familieparty?.minigame?.result),25000);await wait(r=>!r.familieparty?.minigame,20000).catch(()=>{});
console.log('force05',await force('karte-05-altstadt-wo-war-das'));await wait(r=>r.familieparty?.minigame?.status==='lauf',25000);await sleep(500);await answer05();await wait(r=>Boolean(r.familieparty?.minigame?.result),25000);await wait(r=>!r.familieparty?.minigame,20000).catch(()=>{});
console.log('short',await short());await sleep(500);
for(let step=0;step<80;step++){
  const room=await state();const fp=room.familieparty;
  console.log('step',step,room.phase,fp?.round+'/'+fp?.totalRounds,fp?.turnName,'mini',fp?.minigame?.status,'zoll',fp?.zoll?.offen,'duel',fp?.duel?.phase);
  if(room.phase==='finale')break;
  if(fp?.minigame){const m=fp.minigame;if(m.status==='lauf'&&Date.now()>m.endsAt+500){console.log('advance minigame');await advance();}else if(m.status==='ergebnis'&&m.resultAt&&Date.now()>m.resultAt+5500){console.log('advance result');await advance();}await sleep(800);continue;}
  if(fp?.duel){await sleep(800);continue;}
  if(fp?.zoll&&fp.zoll.offen===null){const owner=room.players.find(p=>p.id===fp.zoll.playerId);const pad=pads[owner?.name];if(pad){const b=pad.getByRole('button',{name:/Brücke öffnen/});if(await b.count())await b.click({force:true});}await sleep(700);continue;}
  const turnId=fp?.turnId;const player=room.players.find(p=>p.id===turnId);const pad=pads[player?.name];
  if(!pad){await sleep(500);continue;}
  if(room.phase==='wurf'){let b=pad.getByRole('button',{name:/Würfeln/});if(!await b.count()){await pad.reload({waitUntil:'domcontentloaded'});await sleep(700);b=pad.getByRole('button',{name:/Würfeln/});}if(await b.count()){await b.first().click({force:true});console.log('clicked Würfeln',player.name);}else console.log('no Würfeln',player.name,await pad.locator('button').allInnerTexts());await sleep(1200);continue;}
  if(room.phase==='gabelung'){const b=pad.locator('.fp-junction__targets button').first();if(await b.count())await b.click({force:true});await sleep(800);continue;}
  if(room.phase==='feld'){let b=pad.getByRole('button',{name:'Weiter',exact:true});if(!await b.count()){await pad.reload({waitUntil:'domcontentloaded'});await sleep(700);b=pad.getByRole('button',{name:'Weiter',exact:true});}if(await b.count()){await b.first().click({force:true});console.log('clicked Weiter',player.name);}else console.log('no Weiter',player.name,await pad.locator('button').allInnerTexts());await sleep(1200);continue;}
  await sleep(500);
}
console.log('before finale',(await state()).phase);
for(let step=0;step<30;step++){
  const room=await state();const f=room.familieparty?.finale;
  if(room.phase!=='finale'||!f||f.status!=='lauf')break;
  const now=Date.now();const w=f.window;
  if(w&&now>=w.start+40&&now<=w.end-40){const player=room.players.find(p=>p.id===f.currentPlayerId);const pad=pads[player?.name];const b=pad?.getByRole('button',{name:/JETZT TIPPEN/});if(b&&await b.count())await b.click({force:true});await sleep(400);}
  else await sleep(100);
}
const end=await wait(r=>r.phase==='ergebnis',30000);
console.log('end',JSON.stringify({endBonuses:end.familieparty?.endBonuses,result:end.familieparty?.result},null,2));
await tv.locator('.fp-endbonus').waitFor({state:'visible',timeout:8000}).catch(()=>{});
await tv.screenshot({path:`${OUT}/01-endbonus-tv.png`});
await sleep(2600);
await tv.screenshot({path:`${OUT}/02-endbonus2-tv.png`});
await sleep(2600);
await tv.screenshot({path:`${OUT}/03-endbonus3-tv.png`});
await sleep(3000);
await tv.screenshot({path:`${OUT}/04-podium-tv.png`});
await pads.Nico.screenshot({path:`${OUT}/05-result-390.png`});
const layout=await tv.evaluate(()=>({scrollHeight:document.scrollingElement?.scrollHeight,innerHeight}));
fs.writeFileSync('/tmp/m-finale-proof.json',JSON.stringify({code,endBonuses:end.familieparty?.endBonuses,result:end.familieparty?.result,layout},null,2));
console.log('layout',layout);
await browser.close();
