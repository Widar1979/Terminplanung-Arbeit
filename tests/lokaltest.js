const {chromium}=require('playwright');
const URL='http://127.0.0.1:8765/Plantafel%20ohne%20Installation.html?test-opfs';
(async()=>{
 const b=await chromium.launch({args:['--lang=de-DE'],env:{...process.env,LANG:'de_DE.UTF-8',LANGUAGE:'de'}});
 const ctx=await b.newContext({viewport:{width:1920,height:1080},locale:'de-DE'});
 const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 const opfs=(code)=>p.evaluate(code);
 const fileText=()=>opfs(async()=>{try{const r=await navigator.storage.getDirectory();return await (await (await r.getFileHandle('plantafel.json')).getFile()).text()}catch(e){return 'FEHLT:'+e.name}});
 const btnText=()=>p.textContent('#saveBtn');
 const clickAsk=async(label)=>{await p.waitForSelector('#dlgAsk[open]');await p.click(`#askBtns button:has-text("${label}")`);await p.waitForTimeout(300);};
 // 1) Erster Start
 await p.goto(URL); await p.waitForSelector('#dlgAsk[open]'); console.log('1 Startfrage:',await p.textContent('#askTitle'));
 await clickAsk('Mit Beispieldaten'); await p.waitForSelector('.bar');
 console.log('  Datei angelegt:',(await fileText()).includes('P-2611'),'| Anzeige:',await btnText());
 // 2) Änderung -> nicht gespeichert
 let bb=await p.locator('.bar').filter({hasText:'Pumpstation'}).boundingBox();
 await p.mouse.move(bb.x+150,bb.y+20);await p.mouse.down();await p.mouse.move(bb.x+200,bb.y+20,{steps:4});await p.mouse.move(bb.x+246,bb.y+20,{steps:4});await p.mouse.up();await p.waitForTimeout(700);
 console.log('2 nach Ziehen:',await btnText(),'| Datei unverändert:',(await fileText()).includes('"2026-11-09"'),'| Notfall-Kopie:',await p.evaluate(()=>!!localStorage.getItem('plantafel-notfall:ordner:')));
 await p.screenshot({path:'screenshots/20-lokal-ungespeichert.png'});
 // 3) Strg+S
 await p.keyboard.press('Control+s'); await p.waitForTimeout(600);
 const bk=await opfs(async()=>{const r=await navigator.storage.getDirectory();const s=await r.getDirectoryHandle('Sicherungen');const n=[];for await(const k of s.keys())n.push(k);return n;});
 console.log('3 nach Strg+S:',await btnText(),'| Datei neu:',(await fileText()).includes('"2026-11-12"'),'| Sicherungen:',bk.join(','),'| Notfall weg:',await p.evaluate(()=>!localStorage.getItem('plantafel-notfall:ordner:')));
 // 4) Änderung, dann ohne Speichern neu laden -> Wiederherstellen anbieten
 await p.keyboard.press('n'); await p.waitForSelector('#dlgP[open]'); await p.fill('#formP [name=name]','Ungespeichertes Projekt'); await p.click('#formP [data-save]'); await p.waitForTimeout(500);
 console.log('4 Dialog per Knopf gespeichert:',!(await p.evaluate(()=>$('#dlgP').open)),'| Anzeige:',await btnText());
 await p.waitForTimeout(600); await p.reload(); await p.waitForSelector('#dlgAsk[open]'); console.log('  nach Neuladen:',await p.textContent('#askTitle'));
 await clickAsk('Wiederherstellen'); console.log('  Projekt zurück:',await p.locator('.lab').filter({hasText:'Ungespeichertes Projekt'}).count(),'| Anzeige:',await btnText());
 await p.keyboard.press('Control+s'); await p.waitForTimeout(500);
 // 5) Neuladen ohne Änderungen -> KEINE Rückfrage
 await p.reload(); await p.waitForSelector('.bar'); await p.waitForTimeout(500); console.log('5 normales Neuladen ohne Rückfrage:',!(await p.evaluate(()=>$('#dlgAsk').open)),'| Anzeige:',await btnText());
 // 6) Konflikt: Datei von außen geändert
 await opfs(async()=>{await new Promise(r=>setTimeout(r,1100));const r=await navigator.storage.getDirectory();const h=await r.getFileHandle('plantafel.json');const t=await (await h.getFile()).text();const w=await h.createWritable();await w.write(t.replace('Neubau Lagerhalle Weber','Lagerhalle (fremd geändert)'));await w.close();});
 await p.keyboard.press('e'); await p.waitForSelector('#dlgS[open]'); await p.fill('#formS [name=kunde]','Konflikt-Test'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
 await p.keyboard.press('Control+s'); await p.waitForSelector('#dlgAsk[open]'); console.log('6 Konflikt erkannt:',await p.textContent('#askTitle'));
 await p.screenshot({path:'screenshots/21-lokal-konflikt.png'});
 await clickAsk('Abbrechen'); console.log('  fremde Änderung erhalten:',(await fileText()).includes('fremd geändert'));
 // 7) Beschädigte Datei -> gesperrt, nichts wird gespeichert
 await opfs(async()=>{const r=await navigator.storage.getDirectory();const w=await (await r.getFileHandle('plantafel.json')).createWritable();await w.write('{"projects":[ kaputt');await w.close();});
 await p.evaluate(()=>{window.onbeforeunload=null}); await p.goto('about:blank'); await p.goto(URL); await p.waitForTimeout(1200);
 if(await p.evaluate(()=>$('#dlgAsk').open)) await clickAsk('Verwerfen');
 console.log('7 Warnung sichtbar:',await p.isVisible('#lokalWarn'),'| Anzeige:',await btnText());
 await p.keyboard.press('Control+s'); await p.waitForTimeout(400); console.log('  Datei NICHT überschrieben:',(await fileText())==='{"projects":[ kaputt');
 await p.screenshot({path:'screenshots/22-lokal-gesperrt.png'});
 // 8) Sicherung wiederherstellen
 await p.click('#settings'); await p.waitForSelector('#lkList .bkrow button'); await p.screenshot({path:'screenshots/23-lokal-einstellungen.png'});
 await p.click('#lkList .bkrow button'); await clickAsk('Übernehmen'); await p.keyboard.press('Control+s'); await p.waitForTimeout(600);
 const root=await opfs(async()=>{const r=await navigator.storage.getDirectory();const n=[];for await(const k of r.keys())n.push(k);return n;});
 console.log('8 nach Wiederherstellen+Speichern: Datei gültig:',(await fileText()).includes('"projects"')&&!(await fileText()).includes('kaputt'),'| Ordner:',root.join(', '),'| Anzeige:',await btnText());
 console.log('Fehler:',errs); await b.close();
})();
