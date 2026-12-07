const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({args:['--lang=de-DE'],env:{...process.env,LANG:'de_DE.UTF-8',LANGUAGE:'de'}});
const ctx=await b.newContext({viewport:{width:1920,height:1080},locale:'de-DE'});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
const U='file:///home/user/plantafel/Plantafel%20ohne%20Installation.html';
await p.goto(U);await p.waitForSelector('#dlgAsk[open]');console.log('Start (file://):',await p.textContent('#askTitle'),'| Knöpfe:',(await p.$$eval('#askBtns button',x=>x.map(b=>b.textContent))).join(' / '));
await p.screenshot({path:'screenshots/24-lokal-start.png'});
await p.click('#askBtns button:has-text("Im Browser speichern")');await p.waitForSelector('#dlgAsk[open]');
await p.click('#askBtns button:has-text("Mit Beispieldaten")');await p.waitForSelector('.bar');await p.waitForTimeout(400);
console.log('Browser-Speicher: Daten gespeichert:',await p.evaluate(()=>(localStorage.getItem('plantafel-daten')||'').includes('P-2611')),'| Anzeige:',await p.textContent('#saveBtn'));
// Projekt löschen über eigenes Rückfragefenster
await p.locator('.lab').filter({hasText:'Kälteanlage'}).click();await p.waitForSelector('#dlgP[open]');await p.click('#delP');await p.waitForSelector('#dlgAsk[open]');
console.log('Lösch-Rückfrage:',await p.textContent('#askTitle'));await p.click('#askBtns button:has-text("Löschen")');await p.waitForTimeout(300);
await p.keyboard.press('Control+s');await p.waitForTimeout(400);await p.reload();await p.waitForSelector('.bar');await p.waitForTimeout(300);
console.log('nach Speichern+Neuladen gelöscht:',await p.locator('.lab').filter({hasText:'Kälteanlage'}).count()===0,'| Rückfrage beim Neuladen:',await p.evaluate(()=>$('#dlgAsk').open));
// Kontextmenü/Strg+A
const ctxBlocked=await p.evaluate(()=>{const e=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});document.querySelector('.bar').dispatchEvent(e);return e.defaultPrevented;});
console.log('Kontextmenü unterdrückt:',ctxBlocked);
const hb=await p.evaluate(()=>document.querySelector('header').offsetHeight);console.log('Kopfzeile Höhe (1 Zeile ≈70):',hb);
await p.screenshot({path:'screenshots/25-lokal-uebersicht.png'});
console.log('Fehler:',errs);await b.close();})();
