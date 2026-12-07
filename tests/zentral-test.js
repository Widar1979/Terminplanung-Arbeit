// Test der zentralen Variante (Plantafel.html): immer nur EINE Person bearbeitet, andere sehen zu;
// Übergabe, Übernahme, PC-Ausfall, Passwortschutz, Versionsprüfung, beschädigte Datei.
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
  const writeFile = (p, text) => p.evaluate(async t => { const r = await navigator.storage.getDirectory(); const w = await (await r.getFileHandle('plantafel.json', { create: true })).createWritable(); await w.write(t); await w.close(); }, text);
  const ask = async (p, label) => { await p.waitForSelector('#dlgAsk[open]'); await p.click(`#askBtns button:has-text("${label}")`); await p.waitForTimeout(300); };
  const until = async (fn, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await fn().catch(() => false)) return true; await new Promise(r => setTimeout(r, 250)); } return false; };
  const btn = p => p.textContent('#saveBtn');
  const editing = p => p.evaluate(() => LOKAL.editing());
  const toNov = p => p.evaluate(() => { board.scrollLeft = (dn('2026-11-01') - G.lo) * G.dw; });
  const fill = async (p, values, okText) => {
    await p.waitForSelector('dialog.ask[open] input');
    const inputs = await p.$$('dialog.ask[open] input');
    for (let i = 0; i < values.length; i++) await inputs[i].fill(values[i]);
    await p.click(`dialog.ask[open] button:has-text("${okText}")`);
  };
  const newProject = async (p, name) => { await p.keyboard.press('n'); await p.waitForSelector('#dlgP[open]'); await p.fill('#formP [name=name]', name); await p.click('#formP [data-save]'); };

  // 1) Anna richtet ein (neu → bearbeitet automatisch, fragt Namen)
  const A = await page(); await A.goto(URL); await ask(A, 'Mit Beispieldaten');
  await fill(A, ['Anna'], 'Weiter');
  ok('A: bearbeitet nach dem Anlegen', await until(() => editing(A)));
  ok('A: Datei angelegt, mit Versionsnummer', await until(async () => { const d = await file(A); return d?.projects?.length === 7 && d.app === await A.evaluate(() => VERSION); }));
  ok('A: Knopf ✅ (Bearbeiten beenden)', (await A.textContent('#lock')) === '✅');
  ok('Versionsnummer in der Fußzeile', /^Version \d+\.\d+\.\d+$/.test(await A.textContent('#ver')), await A.textContent('#ver'));

  // 2) Ben öffnet → sieht nur zu
  const B = await page(); await B.goto(URL); await B.waitForSelector('.bar');
  ok('B: nur Ansicht, zeigt wer bearbeitet', await until(async () => (await btn(B)).includes('Anna bearbeitet')), await btn(B));
  ok('B: Knopf ✏️, Hinweis in Fußzeile', (await B.textContent('#lock')) === '✏️' && (await B.textContent('#hint')).includes('Anna bearbeitet seit'));
  await toNov(A); await toNov(B); await B.screenshot({ path: IMG + '/40-zentral-zusehen.png' });
  await B.keyboard.press('n');
  ok('B: Bearbeiten-Versuch → „Wird gerade bearbeitet“', await until(async () => (await B.textContent('#askTitle')).includes('Wird gerade bearbeitet')));
  await B.screenshot({ path: IMG + '/41-zentral-belegt.png' });
  await ask(B, 'Nur ansehen');
  ok('B: bleibt Zuschauer', !(await editing(B)));
  const before = JSON.stringify((await file(B)).projects);
  let bb = await B.locator('.bar').filter({ hasText: 'Lagerhalle' }).boundingBox();
  await B.mouse.move(bb.x + 300, bb.y + 20); await B.mouse.down(); await B.mouse.move(bb.x + 400, bb.y + 20, { steps: 4 }); await B.mouse.up(); await B.waitForTimeout(1200);
  ok('B: Ziehen ändert nichts', JSON.stringify((await file(B)).projects) === before);

  // 3) Anna ändert → Ben sieht es automatisch
  bb = await A.locator('.bar').filter({ hasText: 'Pumpstation' }).boundingBox();
  await A.mouse.move(bb.x + 150, bb.y + 20); await A.mouse.down(); await A.mouse.move(bb.x + 200, bb.y + 20, { steps: 4 }); await A.mouse.move(bb.x + 246, bb.y + 20, { steps: 4 }); await A.mouse.up();
  ok('B sieht die Änderung von A automatisch', await until(async () => (await B.evaluate(() => DB.projects.find(p => p.nr === 'P-2618').start)) === '2026-11-12'));

  // 4) Übergabe: Anna beendet (✅) → Ben kann bearbeiten
  await A.click('#lock');
  ok('A: nach ✅ nur noch Ansicht', await until(async () => !(await editing(A))));
  ok('B: sieht „niemand bearbeitet“', await until(async () => (await btn(B)).includes('Ansicht')));
  await B.click('#lock');
  ok('B: bearbeitet nach Klick auf ✏️ ohne Rückfrage', await until(() => editing(B)));
  await newProject(B, 'Projekt von Ben');
  ok('A sieht das neue Projekt von B', await until(async () => (await A.locator('.lab').filter({ hasText: 'Projekt von Ben' }).count()) === 1));

  // 5) Bewusste Übernahme: Anna übernimmt von Ben
  await A.click('#lock'); await ask(A, 'Bearbeitung übernehmen');
  ok('A: hat übernommen', await until(() => editing(A)));
  ok('B: merkt die Übernahme und sieht nur noch zu', await until(async () => !(await editing(B)), 8000));

  // 6) PC-Ausfall: Annas Fenster schließt ohne ✅ → nach kurzer Zeit kann Ben bearbeiten
  await A.close({ runBeforeUnload: false });
  await B.waitForTimeout(7000);                                  // Testmodus: Sperre verfällt nach 6 s ohne Lebenszeichen
  await B.click('#lock');
  ok('B: nach Ausfall von A ohne Rückfrage bearbeitbar', await until(() => editing(B)));

  // 7) Passwortschutz (B aktiviert, beendet; C muss Passwort eingeben)
  await B.click('#settings'); await B.waitForSelector('#pwOn'); await B.click('#pwOn');
  await fill(B, ['geheim1', 'geheim1'], 'Schutz aktivieren'); await B.waitForTimeout(500);
  ok('Schutz gespeichert (nur Prüfwert, kein Klartext)', await until(async () => { const d = await file(B); return d.schutz?.aktiv && !JSON.stringify(d).includes('geheim1'); }));
  await B.keyboard.press('Escape'); await B.click('#lock');
  ok('B: Bearbeitung beendet', await until(async () => !(await editing(B))));
  const C = await page(); await C.goto(URL); await C.waitForSelector('.bar');
  await C.click('#lock');
  ok('C: ✏️ fragt nach Passwort', await until(async () => (await C.textContent('dialog.ask[open] h2')).includes('Passwort')));
  await C.screenshot({ path: IMG + '/42-zentral-passwort.png' });
  await fill(C, ['falsch'], 'Bearbeiten');
  ok('C: falsches Passwort abgelehnt', await until(async () => (await C.textContent('dialog.ask[open] .err')).includes('Falsches')));
  await fill(C, ['geheim1'], 'Bearbeiten');
  ok('C: richtiges Passwort → bearbeitet', await until(() => editing(C)));
  await C.click('#settings'); await C.waitForSelector('#pwOff'); await C.click('#pwOff'); await fill(C, ['falsch'], 'Schutz ausschalten');
  ok('Ausschalten mit falschem Passwort abgelehnt', await until(async () => (await C.textContent('dialog.ask[open] .err')).includes('Falsches')));
  await fill(C, ['geheim1'], 'Schutz ausschalten');
  ok('Schutz mit Passwort ausgeschaltet', await until(async () => !(await file(C)).schutz));
  await C.keyboard.press('Escape'); await C.click('#lock'); await until(async () => !(await editing(C)));

  // 8) Daten von neuerer Version → Bearbeiten gesperrt
  const d = await file(C); d.app = '9.0.0'; await writeFile(C, JSON.stringify(d, null, 2));
  ok('Neuere Datenversion: Warnung', await until(async () => (await C.isVisible('#lokalWarn')) && (await C.textContent('#lokalWarn')).includes('9.0.0')));
  await C.click('#lock'); await C.waitForTimeout(800);
  ok('Neuere Datenversion: Bearbeiten gesperrt', !(await editing(C)));
  d.app = await C.evaluate(() => VERSION); await writeFile(C, JSON.stringify(d, null, 2));
  ok('Gleiche Version: Warnung verschwindet', await until(async () => !(await C.isVisible('#lokalWarn'))));

  // 9) Beschädigte Datei → gesperrt, nichts wird überschrieben
  await writeFile(C, '{"projects":[ kaputt');
  ok('Beschädigte Datei: Sperre', await until(async () => (await btn(C)).includes('Gesperrt'), 12000));
  await C.click('#lock'); await C.waitForTimeout(1000);
  ok('Beschädigte Datei wurde nicht überschrieben', (await C.evaluate(async () => { const r = await navigator.storage.getDirectory(); return (await (await (await r.getFileHandle('plantafel.json')).getFile()).text()); })) === '{"projects":[ kaputt');

  console.log('\nSeitenfehler:', errs.length ? errs : 'keine');
  console.log(fehler ? `\n${fehler} FEHLER` : '\nAlle Prüfungen bestanden');
  await b.close(); process.exit(fehler || errs.length ? 1 : 0);
})();
