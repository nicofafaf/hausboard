import { chromium } from 'playwright-core';
const b=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox'],env:{...process.env,LD_LIBRARY_PATH:'/tmp/playlibs/lib',FONTCONFIG_PATH:'/tmp/spfonts'}});
const p=await b.newPage({viewport:{width:390,height:844}});
await p.goto('http://127.0.0.1:3007',{waitUntil:'networkidle'});
await p.screenshot({path:'screenshots/runde-j/debug-login.png'});
console.log('url',p.url());
for(const d of '28660'){await p.getByRole('button',{name:`Ziffer ${d}`,exact:true}).click(); await new Promise(r=>setTimeout(r,150));}
await new Promise(r=>setTimeout(r,1500));
console.log('after',p.url());
console.log((await p.locator('body').innerText()).slice(0,500));
await p.screenshot({path:'screenshots/runde-j/debug-login-after.png'});
await b.close();
