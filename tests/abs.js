const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080},locale:'de-DE'});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});p.on('dialog',d=>d.accept());
const data=async()=>(await (await fetch('http://localhost:8080/api/data')).json());
await p.goto('http://localhost:8080');await p.waitForSelector('.abs');await p.waitForTimeout(400);
console.log('Abwesenheits-Balken:',await p.locator('.abs').count(),' Konflikt-Einsätze:',await p.locator('.svc.konf').count());
await p.evaluate(()=>board.scrollTop=9999);await p.waitForTimeout(200);
// Hover über Urlaub Krämer
const kid=(await data()).absences.find(x=>x.person==='J. Krämer').uid;
let bb=await p.locator(`.abs[data-a="${kid}"]`).boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await p.waitForTimeout(300);
await p.screenshot({path:'screenshots/14-urlaub.png'});
// Klick in leere Zeile S. Yilmaz -> Dialog
const tr=await p.locator('.track[data-person="S. Yilmaz"]').boundingBox();
const x=tr.x+(await p.evaluate(()=>(dn('2026-11-16')-G.lo)*G.dw+10));await p.mouse.click(x,tr.y+20);await p.waitForTimeout(300);
console.log('Dialog:',await p.evaluate(()=>$('#dlgA').open),await p.inputValue('#formA [name=person]'),await p.inputValue('#formA [name=start]'),await p.inputValue('#formA [name=end]'),await p.textContent('#absDays'));
await p.screenshot({path:'screenshots/15-urlaub-dialog.png'});
await p.click('#formA [data-save]');await p.waitForTimeout(400);
const y=(await data()).absences.find(x=>x.person==='S. Yilmaz');console.log('angelegt:',y&&y.start,y&&y.end,y&&y.art);
// Ziehen: Urlaub Yilmaz -> Zeile K. Wagner, +7 Tage
bb=await p.locator(`.abs[data-a="${y.uid}"]`).boundingBox();const tw=await p.locator('.track[data-person="K. Wagner"]').boundingBox();
await p.mouse.move(bb.x+30,bb.y+10);await p.mouse.down();await p.mouse.move(bb.x+60,tw.y+20,{steps:6});await p.mouse.move(bb.x+30+7*32,tw.y+20,{steps:6});await p.mouse.up();await p.waitForTimeout(400);
const y2=(await data()).absences.find(x=>x.uid===y.uid);console.log('verschoben:',y2.person,y2.start,y2.end);
// Rückgängig
await p.keyboard.press('Control+z');await p.waitForTimeout(400);const y3=(await data()).absences.find(x=>x.uid===y.uid);console.log('undo:',y3.person,y3.start);
// Einklappen Projekte
await p.evaluate(()=>board.scrollTop=0);await p.click('.sec[data-sec="p"]');await p.waitForTimeout(300);
console.log('Projekte eingeklappt, Balken:',await p.locator('.bar').count());await p.screenshot({path:'screenshots/16-eingeklappt.png'});
await p.click('.sec[data-sec="p"]');await p.waitForTimeout(200);console.log('wieder ausgeklappt:',await p.locator('.bar').count());
// Einsatz-Tooltip mit Konflikt
const c=p.locator('.svc.konf').first();bb=await c.boundingBox();await p.mouse.move(bb.x+5,bb.y+5);await p.waitForTimeout(300);
console.log('Tooltip Konflikt:',(await p.textContent('#tip')).includes('Abwesend'));
console.log('errors',errs);await b.close();})();
