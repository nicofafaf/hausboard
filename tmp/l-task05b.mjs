import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3007';const OUT='screenshots/runde-l';const code='245637';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
async function login(p){await p.goto(BASE,{waitUntil:'domcontentloaded'});await sleep(1100);if(await p.getByRole('button',{name:'Ziffer 1',exact:true}).count()){for(const d of '28660')await p.getByRole('button',{name:`Ziffer ${d}`,exact:true}).click();await p.getByRole('button',{name:'Code bestätigen',exact:true}).click();await p.waitForURL(/neu=1/,{timeout:12000}).catch(()=>{});}}
async function state(){return fetch(`${BASE}/api/spiele/${code}/state?view=tv`,{signal:AbortSignal.timeout(8000)}).then(r=>r.json());}
async function wait(pred,timeout=30000){const until=Date.now()+timeout;while(Date.now()<until){const r=await state().catch(()=>null);if(r&&pred(r))return r;await sleep(150);}throw new Error('timeout');}
const pad=await browser.newPage({viewport:{width:390,height:844}});await login(pad);await pad.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});
const tv=await browser.newPage({viewport:{width:1280,height:720}});await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(900);
let cur=await state();if(cur.familieparty?.minigame)await wait(r=>!r.familieparty?.minigame,20000).catch(()=>{});
console.log(await fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'force',code,game:'karte-05-altstadt-wo-war-das'})}).then(r=>r.json()));
const room=await wait(r=>r.familieparty?.minigame?.status==='lauf'&&Date.now()>r.familieparty.minigame.countdownEndsAt+100,25000);
console.log('task status',room.familieparty.minigame.status,room.familieparty.minigame.countdownEndsAt,Date.now());
await tv.locator('.fp-game__kicker').filter({hasText:'Aufgabe'}).waitFor({timeout:6000});
const box=pad.locator('.fp-pad__task');await box.waitFor({state:'visible',timeout:8000});await box.scrollIntoViewIfNeeded();await sleep(250);
console.log((await box.innerText()).slice(0,120));
await tv.screenshot({path:`${OUT}/05-task-tv.png`});await pad.screenshot({path:`${OUT}/05-task-390.png`});await box.screenshot({path:`${OUT}/05-task-control.png`});
console.log('layout',await tv.evaluate(()=>({scrollHeight:document.scrollingElement?.scrollHeight,innerHeight})));
await browser.close();
