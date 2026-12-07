const {chromium}=require('playwright');
const OUT='/home/user/plantafel/screenshots/';
(async()=>{
 require('fs').mkdirSync(OUT,{recursive:true});
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:1920,height:1080},locale:'de-DE'});
 const pg=await ctx.newPage(); const pg2=await ctx.newPage();
 const errs=[]; for(const p of [pg,pg2]){p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});}
 pg.on('dialog',d=>d.accept());
 await pg.goto('http://localhost:8080'); await pg2.goto('http://localhost:8080');
 await pg.waitForSelector('.bar'); await pg.waitForTimeout(400); const nov=p=>p.evaluate(()=>{board.scrollLeft=(dn('2026-11-01')-G.lo)*G.dw}); await nov(pg); await nov(pg2); await pg.waitForTimeout(200); // Beispieldaten liegen im Nov. 2026
 const data=async()=> (await (await fetch('http://localhost:8080/api/data')).json());
 const live=await pg.textContent('#live'); console.log('live:',live);
 // hover
 const bar=pg.locator('.bar').filter({hasText:'Steuerung Pumpstation'});
 let bb=await bar.boundingBox(); await pg.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2); await pg.waitForTimeout(300);
 await pg.screenshot({path:OUT+'1-tage-hover.png'});
 // drag project +3 days
 const before=(await data()).projects.find(p=>p.nr==='P-2618');
 await pg.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2); await pg.mouse.down(); await pg.mouse.move(bb.x+bb.width/2+50,bb.y+bb.height/2,{steps:5}); await pg.mouse.move(bb.x+bb.width/2+96,bb.y+bb.height/2,{steps:5});
 await pg.screenshot({path:OUT+'2-ziehen.png'}); await pg.mouse.up(); await pg.waitForTimeout(500);
 let after=(await data()).projects.find(p=>p.nr==='P-2618'); console.log('move:',before.start,before.end,'->',after.start,after.end);
 // resize right edge +2 days
 bb=await pg.locator('.bar').filter({hasText:'Steuerung Pumpstation'}).boundingBox();
 await pg.mouse.move(bb.x+bb.width-4,bb.y+20); await pg.mouse.down(); await pg.mouse.move(bb.x+bb.width+30,bb.y+20,{steps:5}); await pg.mouse.move(bb.x+bb.width+60,bb.y+20,{steps:5}); await pg.mouse.up(); await pg.waitForTimeout(500);
 after=(await data()).projects.find(p=>p.nr==='P-2618'); console.log('resize:',after.start,after.end);
 // live on page 2?
 await pg2.waitForTimeout(300); const t2=await pg2.evaluate(()=>DB.projects.find(p=>p.nr==='P-2618').end); console.log('page2 sees end:',t2);
 // undo via Ctrl+Z
 await pg.keyboard.press('Control+z'); await pg.waitForTimeout(500);
 after=(await data()).projects.find(p=>p.nr==='P-2618'); console.log('after undo:',after.start,after.end);
 // drag service to another tech
 const sid=(await data()).services.find(x=>x.kunde==='Druckerei Färber').uid; const s=pg.locator('.svc[data-s="'+sid+'"]'); const sb=await s.boundingBox();
 const tgt=await pg.locator('.track[data-tech="M. Özdemir"]').boundingBox();
 await pg.mouse.move(sb.x+20,sb.y+10); await pg.mouse.down(); await pg.mouse.move(sb.x+30,tgt.y+20,{steps:6}); await pg.mouse.move(sb.x+20+64,tgt.y+20,{steps:6}); await pg.mouse.up(); await pg.waitForTimeout(500);
 const sv=(await data()).services.find(x=>x.kunde==='Druckerei Färber'); console.log('service:',sv.tech,sv.date,sv.days);
 // click empty tech row -> new service dialog
 const tr=await pg.locator('.track[data-tech="J. Krämer"]').boundingBox();
 await pg.mouse.click(tr.x+(await pg.evaluate(()=>(TODAY+9-G.lo)*G.dw+10)), tr.y+20);
 await pg.waitForTimeout(300); console.log('dialog open:',await pg.evaluate(()=>$('#dlgS').open), await pg.inputValue('#formS [name=date]'));
 await pg.fill('#formS [name=kunde]','Testkunde Müller'); await pg.fill('#formS [name=ort]','Neuss, Teststr. 1'); await pg.fill('#formS [name=days]','2'); await pg.selectOption('#formS [name=prio]','hoch');
 await pg.screenshot({path:OUT+'3-dialog-einsatz.png'});
 await pg.click('#formS [data-save]'); await pg.waitForTimeout(500);
 console.log('new svc:',JSON.stringify((await data()).services.find(x=>x.kunde==='Testkunde Müller')));
 // new project via keyboard
 await pg.keyboard.press('n'); await pg.waitForTimeout(200);
 await pg.fill('#formP [name=name]','Testprojekt Erweiterung'); await pg.fill('#formP [name=kunde]','Muster AG');
 await pg.fill('#formP [name=start]','2026-11-18'); await pg.fill('#formP [name=end]','2026-12-10');
 await pg.click('#msAdd'); await pg.fill('#msList .msrow input[type=date]','2026-12-01'); await pg.fill('#msList .msrow input[type=text]','Abnahme');
 await pg.click('#swatches button:nth-child(9)');
 await pg.screenshot({path:OUT+'4-dialog-projekt.png'});
 await pg.click('#formP [data-save]'); await pg.waitForTimeout(500);
 console.log('new proj:',JSON.stringify((await data()).projects.find(x=>x.name==='Testprojekt Erweiterung')));
 // zoom
 await pg.keyboard.press('2'); await pg.waitForTimeout(300); await pg.screenshot({path:OUT+'5-wochen.png'});
 await pg.keyboard.press('3'); await pg.waitForTimeout(300); await pg.screenshot({path:OUT+'6-monate.png'});
 await pg.keyboard.press('1'); await pg.waitForTimeout(300);
 // wall + lock
 await pg.keyboard.press('f'); await pg.keyboard.press('l'); await pg.waitForTimeout(600);
 await pg.screenshot({path:OUT+'7-wandmodus-gesperrt.png'});
 // locked: drag should not change
 const b4=(await data()).projects.find(p=>p.nr==='P-2611');
 bb=await pg.locator('.bar').filter({hasText:'Lagerhalle'}).boundingBox();
 await pg.mouse.move(bb.x+200,bb.y+20); await pg.mouse.down(); await pg.mouse.move(bb.x+300,bb.y+20,{steps:5}); await pg.mouse.up(); await pg.waitForTimeout(400);
 console.log('locked unchanged:', JSON.stringify(b4)===JSON.stringify((await data()).projects.find(p=>p.nr==='P-2611')));
 // touch emulation page
 const tctx=await b.newContext({viewport:{width:1920,height:1080},hasTouch:true}); const tp=await tctx.newPage(); tp.on('pageerror',e=>errs.push(e.message));
 await tp.goto('http://localhost:8080'); await tp.waitForSelector('.bar'); await tp.waitForTimeout(300);
 const kb=await tp.locator('.bar').filter({hasText:'Klinikum'}).boundingBox();
 await tp.touchscreen.tap(kb.x+60,kb.y+15); await tp.waitForTimeout(300); console.log('touch tip pinned:',await tp.evaluate(()=>tip.classList.contains('pinned')));
 await tp.touchscreen.tap(kb.x+60,kb.y+15); await tp.waitForTimeout(300); console.log('touch 2nd tap editor:',await tp.evaluate(()=>$('#dlgP').open));
 console.log('errors:',errs); await b.close();
})();
