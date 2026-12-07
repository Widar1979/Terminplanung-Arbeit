// Belastungstest: zwei Fenster speichern wiederholt gleichzeitig – es darf keine Änderung verloren gehen.
// Aufruf: node zentral-stress.js http://127.0.0.1:8765/Plantafel.html [Runden]
const { chromium } = require('playwright');
const URL = (process.argv[2] || 'http://127.0.0.1:8765/Plantafel.html') + '?test-opfs', RUNDEN = Number(process.argv[3]) || 15;
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 } });
  const errs = [];
  const A = await ctx.newPage(); A.on('pageerror', e => errs.push(e.message));
  await A.goto(URL); await A.waitForSelector('#dlgAsk[open]'); await A.click('#askBtns button:has-text("Mit Beispieldaten")'); await A.waitForTimeout(1500);
  const B = await ctx.newPage(); B.on('pageerror', e => errs.push(e.message)); await B.goto(URL); await B.waitForSelector('.bar'); await B.waitForTimeout(500);
  const file = () => A.evaluate(async () => { const r = await navigator.storage.getDirectory(); return JSON.parse(await (await (await r.getFileHandle('plantafel.json')).getFile()).text()); });
  let verlust = 0;
  for (let i = 0; i < RUNDEN; i++) {
    const tA = i % 3, tB = (i + 1) % 3;                       // wechselnde Eintragsarten
    await Promise.all([
      A.evaluate(([i, t]) => { const k = ['absences', 'projects', 'services'][t], c = ['a', 'p', 's'][t], x = DB[k][1]; return saveItem(c, { ...x, note: 'A' + i }, x); }, [i, tA]),
      B.evaluate(([i, t]) => { const k = ['absences', 'projects', 'services'][t], c = ['a', 'p', 's'][t], x = DB[k][2]; return saveItem(c, { ...x, note: 'B' + i }, x); }, [i, tB]),
    ]);
    // Speichern + Nachkontrolle abwarten
    let ok = false;
    for (let w = 0; w < 30 && !ok; w++) {
      await A.waitForTimeout(400);
      const d = await file(), kA = ['absences', 'projects', 'services'][tA], kB = ['absences', 'projects', 'services'][tB];
      ok = d[kA][1].note === 'A' + i && d[kB][2].note === 'B' + i;
    }
    if (!ok) { verlust++; console.log('Runde', i + 1, ': Änderung verloren'); }
  }
  // Beide Fenster müssen am Ende denselben Stand zeigen wie die Datei
  await A.waitForTimeout(4000);
  const d = await file(), sa = await A.evaluate(() => JSON.stringify([DB.projects, DB.services, DB.absences])), sb = await B.evaluate(() => JSON.stringify([DB.projects, DB.services, DB.absences]));
  const gleich = sa === JSON.stringify([d.projects, d.services, d.absences]) && sb === sa;
  console.log(`Runden mit Verlust: ${verlust} von ${RUNDEN} · Fenster und Datei gleich: ${gleich} · Seitenfehler: ${errs.length}`);
  await b.close(); process.exit(verlust || !gleich || errs.length ? 1 : 0);
})();
