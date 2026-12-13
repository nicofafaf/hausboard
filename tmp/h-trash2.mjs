import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
const token=JSON.parse(fs.readFileSync('/tmp/runde-f-session.json','utf8')).token;
const title='Runde H Testaufgabe';
const browser=await chromium.launch({executablePath:'/tmp/chromium',args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844}}); await context.addCookies([{name:'hausboard_session',value:token,domain:'127.0.0.1',path:'/'}]);
const page=await context.newPage(); page.on('dialog',d=>d.accept());
await page.goto('http://127.0.0.1:3006/verwaltung',{waitUntil:'networkidle'}); await page.waitForTimeout(500);
console.log('details',await page.locator('.manage__group summary').allTextContents());
const groups=page.locator('.manage__group');
for(let i=0;i<await groups.count();i++){ if((await groups.nth(i).innerText()).includes(title)){ await groups.nth(i).locator('summary').click(); break; } }
await page.waitForTimeout(300);
console.log('row count',await page.locator('li.manage__task',{hasText:title}).count(),'buttons',await page.locator('li.manage__task',{hasText:title}).getByRole('button').allTextContents());
const row=page.locator('li.manage__task',{hasText:title}).first();
await row.getByRole('button',{name:'Löschen'}).click(); await page.waitForTimeout(1200);
console.log('db deletedAt',await p.task.findFirst({where:{title},select:{deletedAt:true}}));
await page.goto('http://127.0.0.1:3006/papierkorb',{waitUntil:'networkidle'}); await page.waitForTimeout(500);
console.log('trash titlecount',await page.getByText(title,{exact:true}).count());
await page.screenshot({path:'screenshots/runde-h/trash-390.png',fullPage:true});
const trow=page.locator('li.paper__row',{hasText:title}).first();
if(await trow.count()){ await trow.getByRole('button',{name:'Zurückholen'}).click(); await page.waitForTimeout(1000); }
console.log('db after restore',await p.task.findFirst({where:{title},select:{deletedAt:true}}));
await browser.close(); await p.$disconnect();
