const {chromium}=require('playwright');const IMG=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--lang=de-DE'],env:{...process.env,LANG:'de_DE.UTF-8',LANGUAGE:'de',LC_ALL:'de_DE.UTF-8'}});
const ctx=await b.newContext({viewport:{width:1920,height:1080},locale:'de-DE',deviceScaleFactor:1});
const p=await ctx.newPage();p.on('dialog',d=>d.accept());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8080');await p.waitForSelector('.bar');await p.waitForTimeout(500);
const shot=async(n,clip)=>{await p.waitForTimeout(300);await p.screenshot({path:IMG+'/'+n+'.png',...(clip?{clip}:{})});};
await p.mouse.move(5,1070);await shot('uebersicht');
// Projekt-Tooltip
let bb=await p.locator('.bar').filter({hasText:'Lagerhalle'}).boundingBox();await p.mouse.move(bb.x+420,bb.y+20);await shot('tooltip-projekt',{x:340,y:160,width:1100,height:520});
// Feiertag
const h=p.locator('.sc.day[data-h]').first();bb=await h.boundingBox();await p.mouse.move(bb.x+10,bb.y+15);await shot('tooltip-feiertag',{x:600,y:60,width:700,height:260});
// Einsatz mit Konflikt
bb=await p.locator('.svc.konf').first().boundingBox();await p.mouse.move(bb.x+8,bb.y+8);await p.waitForTimeout(300);
{const t=await p.locator('#tip').boundingBox();const x0=Math.min(bb.x,t.x)-30,y0=Math.min(bb.y,t.y)-20,x1=Math.max(bb.x+bb.width,t.x+t.width)+30,y1=Math.max(bb.y+bb.height,t.y+t.height)+20;await shot('tooltip-einsatz',{x:x0,y:y0,width:x1-x0,height:y1-y0});}
// Ziehen
bb=await p.locator('.bar').filter({hasText:'Pumpstation'}).boundingBox();await p.mouse.move(bb.x+200,bb.y+20);await p.mouse.down();await p.mouse.move(bb.x+260,bb.y+20,{steps:5});await p.mouse.move(bb.x+296,bb.y+20,{steps:5});
await shot('ziehen',{x:340,y:330,width:1200,height:200});await p.keyboard.press('Escape');
await p.mouse.move(bb.x+200,bb.y+20,{steps:5});await p.mouse.up();await p.waitForTimeout(300);
// Dialoge
await p.locator('.bar').filter({hasText:'Lagerhalle'}).click({position:{x:420,y:20}});await shot('dialog-projekt',{x:520,y:120,width:880,height:840});await p.keyboard.press('Escape');
const sid=await p.evaluate(()=>DB.services.find(s=>s.kunde==='Kita Sonnenschein').uid);await p.evaluate(id=>openService(SV(id)),sid);await shot('dialog-einsatz',{x:520,y:250,width:880,height:600});await p.keyboard.press('Escape');
await p.evaluate(()=>openAbsence(null,{person:'J. Krämer',date:'2026-11-23'}));await shot('dialog-urlaub',{x:520,y:330,width:880,height:440});await p.keyboard.press('Escape');
await p.click('#settings');await shot('dialog-einstellungen',{x:520,y:250,width:880,height:600});await p.keyboard.press('Escape');
// Kopfzeile
await shot('kopfzeile',{x:0,y:0,width:1920,height:70});
// Wochen / Monate
await p.keyboard.press('2');await shot('wochen');await p.keyboard.press('3');await shot('monate');await p.keyboard.press('1');
// Urlaubsbereich
await p.evaluate(()=>{board.scrollTop=9999});await p.mouse.move(5,1070);await shot('urlaub');
await p.evaluate(()=>{board.scrollTop=0});
// Wandmodus + gesperrt
await p.keyboard.press('f');await p.keyboard.press('l');await p.waitForTimeout(3800);await shot('wandmodus');
await p.keyboard.press('l');await p.keyboard.press('f');
console.log('errors',errs);await b.close();})();
