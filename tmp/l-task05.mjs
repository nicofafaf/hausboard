import { chromium } from 'playwright-core';
const BASE='http://127.0.0.1:3007';const OUT='screenshots/runde-l';const code='146250';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
const pad=await browser.newPage({viewport:{width:390,height:844}});
await pad.goto(BASE,{waitUntil:'domcontentloaded'});await sleep(1100);
if(await pad.getByRole('button',{name:'Ziffer 1',exact:true}).count()){for(const d of '28660')await pad.getByRole('button',{name:`Ziffer ${d}`,exact:true}).click();await pad.getByRole('button',{name:'Code bestätigen',exact:true}).click();await pad.waitForURL(/neu=1/,{timeout:12000}).catch(()=>{});}
console.log(await fetch(`${BASE}/api/dev/schleuse`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'force',code,game:'karte-05-altstadt-wo-war-das'})}).then(r=>r.json()));
await sleep(4500);
await pad.goto(`${BASE}/spiele/familieparty/${code}`,{waitUntil:'domcontentloaded'});
const tv=await browser.newPage({viewport:{width:1280,height:720}});await tv.goto(`${BASE}/familieparty/spiel/tv?code=${code}`,{waitUntil:'domcontentloaded'});await sleep(1200);
const box=pad.locator('.fp-pad__task');await box.waitFor({state:'visible',timeout:8000});await box.scrollIntoViewIfNeeded();await sleep(250);
console.log((await box.innerText()).slice(0,200));
await tv.screenshot({path:`${OUT}/05-task-tv.png`});await pad.screenshot({path:`${OUT}/05-task-390.png`});await box.screenshot({path:`${OUT}/05-task-control.png`});
await browser.close();
