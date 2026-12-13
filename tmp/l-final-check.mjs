import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3007';const OUT='screenshots/runde-l';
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
if(!code)throw new Error('no room');
console.log('room',code);
for(const [pin,name] of [['08162','selina'],['65878','lukas']]){const p=await browser.newPage({viewport:{width:390,height:844}});await login(p,pin);await p.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});await sleep(500);}
const pad=await browser.newPage({viewport:{width:390,height:844}});await login(pad,'28660');await pad.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});
const tv=await browser.newPage({viewport:{width:1280,height:720}});await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(1200);
await host.getByRole('button',{name:/^Partie starten/}).first().click();await sleep(2000);
async function force(game){return fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'force',code,game})}).then(r=>r.json());}
async function state(){return fetch(`${BASE}/api/spiele/${code}/state?view=tv`,{signal:AbortSignal.timeout(10000)}).then(r=>r.json());}
async function wait(pred,timeout=25000){const until=Date.now()+timeout;while(Date.now()<until){const r=await state().catch(()=>null);if(r&&pred(r))return r;await sleep(150);}throw new Error('timeout');}
const proof={code};
console.log('force02',await force('karte-02-zahlenjagd-campus'));await sleep(4500);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await pad.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});await sleep(1000);
const box=pad.locator('.fp-pad__task');await box.waitFor({state:'visible',timeout:10000});await box.scrollIntoViewIfNeeded();
const text=await box.innerText();const val=text.match(/Suche die Zahl (\d+)/)?.[1];await box.locator('button').filter({hasText:new RegExp(`^${val}$`)}).first().click({force:true});
const ended=await wait(r=>Boolean(r.familieparty?.minigame?.result),20000);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(500);
await tv.screenshot({path:`${OUT}/02-result-tv.png`});
proof.result02=ended.familieparty.minigame.result;
proof.result02Layout=await tv.evaluate(()=>({scrollHeight:document.scrollingElement?.scrollHeight,innerHeight}));
await wait(r=>!r.familieparty?.minigame,15000).catch(()=>{});
console.log('force05',await force('karte-05-altstadt-wo-war-das'));await sleep(4500);
await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(500);
proof.task05Layout=await tv.evaluate(()=>({scrollHeight:document.scrollingElement?.scrollHeight,innerHeight}));
await tv.screenshot({path:`${OUT}/05-task-tv.png`});
fs.writeFileSync('/tmp/l-final-check.json',JSON.stringify(proof,null,2));
console.log(JSON.stringify(proof,null,2));
await browser.close();
