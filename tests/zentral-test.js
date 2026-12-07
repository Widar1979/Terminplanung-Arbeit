// Test der zentralen Variante (Plantafel.html): zwei „Personen“ (zwei Fenster) auf derselben Datei,
// automatisches Speichern + Zusammenführen, Passwortschutz.
// Aufruf: Plantafel.html über http bereitstellen, dann  node zentral-test.js http://127.0.0.1:8765/Plantafel.html  [Bildordner]
const { chromium } = require('playwright');
const URL = (process.argv[2] || 'http://127.0.0.1:8765/Plantafel.html') + '?test-opfs';
const IMG = process.argv[3] || '.';
let fehler = 0;
const ok = (name, cond, extra = '') => { console.log((cond ? 'OK    ' : 'FEHLER') + '  ' + name + (extra ? '  (' + extra + ')' : '')); if (!cond) fehler++; };

(async () => {
  const b = await chromium.launch({ args: ['--lang=de-DE'], env: { ...process.env, LANG: 'de_DE.UTF-8', LANGUAGE: 'de' } });
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'de-DE' });
  const errs = [];
  const page = async () => { const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
  const file = p => p.evaluate(async () => { const r = await navigator.storage.getDirectory(); try { return JSON.parse(await (await (await r.getFileHandle('plantafel.json')).getFile()).text()); } catch { return null; } });
  const ask = async (p, label) => { await p.waitForSelector('#dlgAsk[open]'); await p.click(`#askBtns button:has-text("${label}")`); await p.waitForTimeout(300); };
  const until = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 250)); } return false; };
  const btn = p => p.textContent('#saveBtn');
  // Beispieldaten liegen im November 2026 – dorthin scrollen (Test soll nicht vom heutigen Datum abhängen)
  const toNov = p => p.evaluate(() => { board.scrollLeft = (dn('2026-11-01') - G.lo) * G.dw; });
  const pw = async (p, values, okText) => {
    await p.waitForSelector('dialog.ask[open] input[type=password]');
    const inputs = await p.$$('dialog.ask[open] input[type=password]');
    for (let i = 0; i < values.length; i++) await inputs[i].fill(values[i]);
    await p.click(`dialog.ask[open] button:has-text("${okText}")`);
  };

  // 1) Person A richtet ein
  const A = await page(); await A.goto(URL); await ask(A, 'Mit Beispieldaten'); await A.waitForSelector('.bar');
  ok('A: Datei angelegt', await until(async () => (await file(A))?.projects?.length === 7));
  ok('A: Anzeige „Gespeichert“', await until(async () => (await btn(A)).includes('Gespeichert')));

  // 2) Person B öffnet dieselbe Datei
  const B = await page(); await B.goto(URL); await B.waitForSelector('.bar');
  ok('B: sieht dieselben Projekte', (await B.locator('.lab[data-p]').count()) === 7);

  // 3) Gleichzeitige Änderungen: A verschiebt ein Projekt, B legt ein Projekt an
  await toNov(A); await toNov(B); await A.waitForTimeout(300);
  let bb = await A.locator('.bar').filter({ hasText: 'Pumpstation' }).boundingBox();
  await A.mouse.move(bb.x + 150, bb.y + 20); await A.mouse.down(); await A.mouse.move(bb.x + 200, bb.y + 20, { steps: 4 }); await A.mouse.move(bb.x + 246, bb.y + 20, { steps: 4 }); await A.mouse.up();
  await B.keyboard.press('n'); await B.waitForSelector('#dlgP[open]'); await B.fill('#formP [name=name]', 'Projekt von B'); await B.click('#formP [data-save]');
  ok('Datei enthält beide Änderungen', await until(async () => { const d = await file(A); return d && d.projects.some(p => p.name === 'Projekt von B') && d.projects.find(p => p.nr === 'P-2618').start === '2026-11-12'; }));
  ok('A sieht das Projekt von B (Nachladen)', await until(async () => (await A.locator('.lab').filter({ hasText: 'Projekt von B' }).count()) === 1));
  ok('B sieht die Verschiebung von A', await until(async () => (await B.evaluate(() => DB.projects.find(p => p.nr === 'P-2618').start)) === '2026-11-12'));

  // 4) Echt gleichzeitig (gleiche Sekunde): A ändert Urlaub, B ändert einen Einsatz
  await Promise.all([
    A.evaluate(() => { const x = DB.absences.find(a => a.person === 'J. Krämer'); return saveItem('a', { ...x, note: 'von A' }, x); }),
    B.evaluate(() => { const s = DB.services.find(x => x.nr === 'S-1041'); return saveItem('s', { ...s, note: 'von B' }, s); }),
  ]);
  ok('Gleichzeitig gespeichert: keine Änderung verloren', await until(async () => { const d = await file(A); return d.absences.find(a => a.person === 'J. Krämer').note === 'von A' && d.services.find(s => s.nr === 'S-1041').note === 'von B'; }));

  // 4b) Ernstfall gezielt: A speichert, danach überschreibt ein „Kollege“ die Datei mit einem veralteten Stand
  const alt = await A.evaluate(async () => { const r = await navigator.storage.getDirectory(); return (await (await (await r.getFileHandle('plantafel.json')).getFile()).text()); });
  await A.evaluate(() => { const x = DB.projects.find(p => p.nr === 'P-2614'); return saveItem('p', { ...x, note: 'wichtig von A' }, x); });
  ok('A: Änderung gespeichert', await until(async () => (await file(A)).projects.find(p => p.nr === 'P-2614').note === 'wichtig von A'));
  await A.evaluate(async t => { const r = await navigator.storage.getDirectory(); const d = JSON.parse(t); d.services[0].note = 'Kollege'; const w = await (await r.getFileHandle('plantafel.json')).createWritable(); await w.write(JSON.stringify(d, null, 2)); await w.close(); }, alt);
  ok('Überschriebene Änderung von A automatisch wieder eingespielt (Kollegen-Änderung bleibt)', await until(async () => { const d = await file(A); return d.projects.find(p => p.nr === 'P-2614').note === 'wichtig von A' && d.services[0].note === 'Kollege'; }, 10000));

  // 5) Passwortschutz aktivieren (A)
  await A.click('#settings'); await A.waitForSelector('#pwOn'); await A.screenshot({ path: IMG + '/30-zentral-einstellungen.png' });
  await A.click('#pwOn'); await pw(A, ['geheim1', 'geheim2'], 'Schutz aktivieren');
  ok('Ungleiche Passwörter werden abgelehnt', await until(async () => (await A.textContent('dialog.ask[open] .err')).includes('stimmen nicht')));
  await pw(A, ['geheim1', 'geheim1'], 'Schutz aktivieren'); await A.waitForTimeout(400);
  ok('Schutz in Datei gespeichert (nur Prüfwert, kein Klartext)', await until(async () => { const d = await file(A); return d.schutz?.aktiv && !JSON.stringify(d).includes('geheim1'); }));
  await A.keyboard.press('Escape');
  ok('A bleibt angemeldet (🔓)', (await A.textContent('#lock')) === '🔓');

  // 6) B wird schreibgeschützt
  ok('B: nach Nachladen schreibgeschützt (🔑)', await until(async () => (await B.textContent('#lock')) === '🔑'));
  await B.screenshot({ path: IMG + '/31-zentral-schreibgeschuetzt.png' });
  const before = JSON.stringify((await file(B)).projects);
  bb = await B.locator('.bar').filter({ hasText: 'Lagerhalle' }).boundingBox();
  await B.mouse.move(bb.x + 300, bb.y + 20); await B.mouse.down(); await B.mouse.move(bb.x + 400, bb.y + 20, { steps: 4 }); await B.mouse.up(); await B.waitForTimeout(1500);
  ok('B: Ziehen ohne Anmeldung ändert nichts', JSON.stringify((await file(B)).projects) === before);
  await B.keyboard.press('n');
  ok('B: Neues Projekt → Anmeldefenster', await until(async () => (await B.textContent('dialog.ask[open] h2').catch(() => '')).includes('Anmelden')));
  await B.screenshot({ path: IMG + '/32-zentral-anmelden.png' });
  await pw(B, ['falsch'], 'Anmelden');
  ok('B: falsches Passwort abgelehnt', await until(async () => (await B.textContent('dialog.ask[open] .err')).includes('Falsches')));
  await pw(B, ['geheim1'], 'Anmelden');
  ok('B: richtiges Passwort → angemeldet', await until(async () => (await B.textContent('#lock')) === '🔓'));
  await B.keyboard.press('n'); await B.waitForSelector('#dlgP[open]'); await B.fill('#formP [name=name]', 'Nach Anmeldung'); await B.click('#formP [data-save]');
  ok('B: Bearbeiten nach Anmeldung gespeichert', await until(async () => (await file(B)).projects.some(p => p.name === 'Nach Anmeldung')));

  // 7) Schutz ausschalten nur mit Passwort (B)
  await B.click('#settings'); await B.waitForSelector('#pwOff'); await B.click('#pwOff'); await pw(B, ['falsch'], 'Schutz ausschalten');
  ok('Ausschalten mit falschem Passwort abgelehnt', await until(async () => (await B.textContent('dialog.ask[open] .err')).includes('Falsches')));
  await B.click('dialog.ask[open] button:has-text("Abbrechen")'); await B.waitForTimeout(300);
  ok('Schutz bleibt aktiv', (await file(B)).schutz?.aktiv === true);
  await B.click('#pwChange'); await pw(B, ['geheim1', 'neues123', 'neues123'], 'Passwort ändern'); await B.waitForTimeout(800);
  await B.click('#pwOff'); await pw(B, ['geheim1'], 'Schutz ausschalten');
  ok('Altes Passwort gilt nach Änderung nicht mehr', await until(async () => (await B.textContent('dialog.ask[open] .err')).includes('Falsches')));
  await pw(B, ['neues123'], 'Schutz ausschalten'); await B.waitForTimeout(500);
  ok('Schutz mit richtigem Passwort ausgeschaltet', await until(async () => !(await file(B)).schutz));
  await B.keyboard.press('Escape');
  ok('A: nach Nachladen wieder frei bearbeitbar', await until(async () => !(await A.evaluate(() => LOKAL.needsLogin())) && (await A.textContent('#lock')) !== '🔑'));

  // 8) Beschädigte Datei → gesperrt, nichts wird überschrieben; nach Reparatur automatisch frei
  await A.evaluate(async () => { const r = await navigator.storage.getDirectory(); const w = await (await r.getFileHandle('plantafel.json')).createWritable(); await w.write('{"projects":[ kaputt'); await w.close(); });
  ok('Beschädigte Datei: Warnung/Sperre', await until(async () => (await btn(A)).includes('Gesperrt'), 10000));
  await A.evaluate(() => saveItem('p', { ...DB.projects[0], note: 'darf nicht gespeichert werden' }, DB.projects[0])).catch(() => {});
  await A.waitForTimeout(1500);
  ok('Beschädigte Datei wurde nicht überschrieben', await A.evaluate(async () => { const r = await navigator.storage.getDirectory(); return (await (await (await r.getFileHandle('plantafel.json')).getFile()).text()) === '{"projects":[ kaputt'; }));
  await A.screenshot({ path: IMG + '/33-zentral-gesperrt.png' });

  console.log('\nSeitenfehler:', errs.length ? errs : 'keine');
  console.log(fehler ? `\n${fehler} FEHLER` : '\nAlle Prüfungen bestanden');
  await b.close(); process.exit(fehler || errs.length ? 1 : 0);
})();
