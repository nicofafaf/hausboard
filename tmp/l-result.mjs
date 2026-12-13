import fs from 'node:fs';
import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3007';
const OUT='screenshots/runde-l';
const code='146250';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
async function login(p){await p.goto(BASE,{waitUntil:'domcontentloaded'});await sleep(1100);if(await p.getByRole('button',{name:'Ziffer 1',exact:true}).count()){for(const d of '28660')await p.getByRole('button',{name:`Ziffer ${d}`,exact:true}).click();const go=p.getByRole('button',{name:'Code bestätigen',exact:true});if(await go.isEnabled().catch(()=>false))await go.click();await p.waitForURL(/neu=1/,{timeout:12000}).catch(()=>{});}}
async function state(){try{return await fetch(`${BASE}/api/spiele/${code}/state?view=tv`,{signal:AbortSignal.timeout(5000)}).then(r=>r.json());}catch{return null;}}
async function wait(pred,timeout=30000){const until=Date.now()+timeout;while(Date.now()<until){const r=await state();if(r&&pred(r))return r;await sleep(100);}throw new Error('state timeout');}
async function force(game){return fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'force',code,game})}).then(r=>r.json());}
const pad=await browser.newPage({viewport:{width:390,height:844}});pad.setDefaultTimeout(15000);await login(pad);await pad.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});
const tv=await browser.newPage({viewport:{width:1280,height:720}});tv.setDefaultTimeout(15000);await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(1000);
const proof={};
for(const game of ['karte-02-zahlenjagd-campus','karte-05-altstadt-wo-war-das']){
 const current=await state();
 if(current?.familieparty?.minigame?.gameId!==game){if(current?.familieparty?.minigame)await wait(r=>!r.familieparty?.minigame,20000).catch(()=>{});console.log('force',game,await force(game));}
 let room=await wait(r=>r.familieparty?.minigame?.status==='lauf',30000);
 const box=pad.locator('.fp-pad__task');await box.waitFor({state:'visible',timeout:12000});await box.scrollIntoViewIfNeeded();await sleep(200);
 if(game.startsWith('karte-02')){
   const text=await box.innerText();const m=text.match(/Suche die Zahl (\d+)/);const val=m?.[1];const btn=box.locator('button').filter({hasText:new RegExp(`^${val}$`)}).first();console.log('tap',val,await btn.count());await btn.click({force:true});
 }else{await box.locator('button').first().click({force:true});}
 const ended=await wait(r=>Boolean(r.familieparty?.minigame?.result),20000);
 const result=ended.familieparty.minigame.result;console.log('RESULT',game,result.winnerName,result.ranking);
 const short=game.split('-')[1];
 await tv.locator('.fp-game__kicker').filter({hasText:'Auswertung'}).waitFor({timeout:6000});await sleep(250);
 await tv.screenshot({path:`${OUT}/${short}-result-tv.png`});
 proof[game]={winnerId:result.winnerId,winnerName:result.winnerName,ranking:result.ranking};
 fs.writeFileSync('/tmp/l-result-proof.json',JSON.stringify(proof,null,2));
 await wait(r=>!r.familieparty?.minigame,20000).catch(()=>{});
}
await browser.close();
