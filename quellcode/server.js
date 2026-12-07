// Projekt-Plantafel – Server (nur Node.js, keine Zusatzpakete nötig)
// Start:  node server.js        (Port änderbar mit:  PORT=9000 node server.js)
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 8080;
// Datenordner: DATA_DIR (vom Startskript gesetzt) – sonst neben dem Programmordner "Daten",
// bzw. der frühere Ort "data" im Programmordner, falls dort schon Daten liegen.
const DATA_DIR = process.env.DATA_DIR
  || (fs.existsSync(path.join(__dirname, 'data', 'plantafel.json')) ? path.join(__dirname, 'data')
  : path.basename(__dirname).toLowerCase() === 'programm' ? path.join(__dirname, '..', 'Daten')
  : path.join(__dirname, 'data'));
const DATA_FILE = path.join(DATA_DIR, 'plantafel.json');
const BACKUP_DIR = path.join(DATA_DIR, 'sicherungen');
const LOCK_FILE = path.join(DATA_DIR, 'server.lock');
const PUBLIC = path.join(__dirname, 'public');
const EMPTY = () => ({ version: 1, techs: [], employees: [], projects: [], services: [], absences: [] });
const stamp = (when) => { const d = when || new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`; };
const sleepSync = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/* ---------- Daten sicher laden ----------
   - Datei beschädigt  -> wird NICHT überschrieben, sondern umbenannt; neueste lesbare Sicherung wird geladen
   - Datei fehlt, aber Sicherungen vorhanden -> neueste Sicherung wird wiederhergestellt               */
function readJson(f) { const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (!d || !Array.isArray(d.projects)) throw new Error('Kein Plantafel-Format'); return d; }
function backupFiles() {
  const out = [];
  for (const sub of ['stuendlich', 'taeglich', '']) {
    const dir = path.join(BACKUP_DIR, sub);
    try { for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) out.push(path.join(dir, f)); } catch {}
  }
  return out.map(f => ({ f, t: fs.statSync(f).mtimeMs })).sort((a, b) => b.t - a.t).map(x => x.f);
}
function loadData() {
  if (fs.existsSync(DATA_FILE)) {
    try { return readJson(DATA_FILE); } catch (e) {
      const bad = DATA_FILE.replace(/\.json$/, `.BESCHAEDIGT-${stamp()}.json`);
      fs.renameSync(DATA_FILE, bad);
      console.error(`\n!!! Datendatei war beschädigt (${e.message}). Sie wurde aufbewahrt als:\n    ${bad}`);
    }
  }
  for (const f of [DATA_FILE + '.tmp', ...backupFiles()]) {
    try { const d = readJson(f); console.log(`Daten wiederhergestellt aus: ${f}`); return d; } catch {}
  }
  if (process.env.DEMO) { console.log('DEMO: Beispieldaten angelegt in', DATA_FILE); return require('./seed.js')(); }
  console.log('Neue, leere Plantafel angelegt:', DATA_FILE);
  return EMPTY();
}

/* ---------- Daten sicher speichern ----------
   1. in Hilfsdatei schreiben und auf die Platte zwingen (übersteht Stromausfall)
   2. Hilfsdatei ersetzt die Datendatei in einem Schritt (nie halb geschrieben)
   3. Sicherung: Stand am Ende jedes Tages, höchstens 1 Monat (31 Dateien) wird aufbewahrt                     */
let lastGood = '';
function writeFileDurable(file, text) {
  const fd = fs.openSync(file, 'w');
  try { fs.writeSync(fd, text); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}
function save() {
  const text = JSON.stringify(db, null, 2);
  const tmp = DATA_FILE + '.tmp';
  writeFileDurable(tmp, text);
  let err;
  for (let i = 0; i < 10; i++) {               // Virenscanner/Backup-Programme sperren Dateien manchmal kurz
    try { fs.renameSync(tmp, DATA_FILE); err = null; break; } catch (e) { err = e; sleepSync(100); }
  }
  if (err) { writeFileDurable(DATA_FILE, text); try { fs.unlinkSync(tmp); } catch {} }
  lastGood = text;
  backup();
}
const KEEP_DAYS = 30;   // heute + 30 Vortage = max. 31 Sicherungen (1 Monat)
function backup() {
  try {
    const dir = path.join(BACKUP_DIR, 'taeglich'); fs.mkdirSync(dir, { recursive: true });
    const today = stamp().slice(0, 10);
    // Die Sicherung des heutigen Tages wird bei jeder Änderung aktualisiert (= immer der neueste Stand),
    // Sicherungen der Vortage bleiben unverändert erhalten
    fs.copyFileSync(DATA_FILE, path.join(dir, `plantafel-${today}.json`));
    // Sicherungen, die älter als 1 Monat sind, löschen
    const limit = new Date(); limit.setDate(limit.getDate() - KEEP_DAYS);
    const cut = stamp(limit).slice(0, 10);
    for (const f of fs.readdirSync(dir)) {
      const m = f.match(/^plantafel-(\d{4}-\d{2}-\d{2})\.json$/);
      if (m && m[1] < cut) fs.unlinkSync(path.join(dir, f));
    }
    // frühere stündliche Sicherungen (ältere Programmversion) entfernen
    const hourly = path.join(BACKUP_DIR, 'stuendlich');
    if (fs.existsSync(hourly)) fs.rmSync(hourly, { recursive: true, force: true });
  } catch (e) { console.error('Sicherung fehlgeschlagen:', e.message); }
}

let db;
function initData() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = loadData();
  db.version = db.version || 1;
  // Ältere Datendateien ergänzen (Urlaubsplanung kam später dazu)
  db.techs ||= []; db.projects ||= []; db.services ||= [];
  db.absences ||= [];
  if (!Array.isArray(db.employees)) {
    const names = [...db.techs];
    db.projects.forEach(p => [p.pl, ...(p.team || [])].forEach(n => { if (n && !names.includes(n)) names.push(n); }));
    db.employees = names;
  }
  save();
}

// ---------- Live-Updates (Server-Sent Events) ----------
const clients = new Set();
function broadcast() {
  const msg = `data: ${JSON.stringify(db)}\n\n`;
  for (const res of clients) res.write(msg);
}
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 25000);

function commit() {
  db.version++; db.updated = new Date().toISOString();
  try { save(); }
  catch (e) {
    // Speichern fehlgeschlagen: Änderung verwerfen, letzter gespeicherter Stand bleibt gültig
    db = JSON.parse(lastGood);
    console.error('FEHLER beim Speichern:', e.message);
    throw new Error('Speichern fehlgeschlagen – Änderung wurde NICHT übernommen. Bitte erneut versuchen.');
  }
  broadcast();
}

// ---------- Validierung ----------
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max = 300) => (v == null ? '' : String(v)).slice(0, max).trim();
function cleanProject(p) {
  const o = {
    uid: str(p.uid, 40) || crypto.randomUUID(),
    nr: str(p.nr, 30), name: str(p.name, 120), kunde: str(p.kunde, 120), ort: str(p.ort, 200),
    pl: str(p.pl, 80), start: str(p.start, 10), end: str(p.end, 10),
    color: /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : '#3b82f6',
    status: ['geplant', 'läuft', 'kritisch', 'abgeschlossen'].includes(p.status) ? p.status : 'geplant',
    progress: Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0))),
    team: Array.isArray(p.team) ? p.team.map(t => str(t, 80)).filter(Boolean).slice(0, 30) : [],
    ms: Array.isArray(p.ms) ? p.ms.filter(m => m && DATE.test(m.d)).map(m => ({ d: m.d, t: str(m.t, 120) })).slice(0, 30) : [],
    note: str(p.note, 1000),
  };
  if (!o.name) throw new Error('Projektname fehlt');
  if (!DATE.test(o.start) || !DATE.test(o.end)) throw new Error('Start- oder Enddatum ungültig');
  if (o.end < o.start) throw new Error('Ende liegt vor dem Start');
  return o;
}
function cleanService(s) {
  const o = {
    uid: str(s.uid, 40) || crypto.randomUUID(),
    nr: str(s.nr, 30), art: str(s.art, 80) || 'Einsatz', kunde: str(s.kunde, 120), ort: str(s.ort, 200),
    tech: str(s.tech, 80), date: str(s.date, 10),
    days: Math.max(1, Math.min(60, Math.round(Number(s.days) || 1))),
    prio: s.prio === 'hoch' ? 'hoch' : 'normal', projekt: str(s.projekt, 40), note: str(s.note, 1000),
  };
  if (!o.kunde) throw new Error('Kunde fehlt');
  if (!DATE.test(o.date)) throw new Error('Datum ungültig');
  if (!o.tech) throw new Error('Techniker fehlt');
  return o;
}
const ABS_ARTEN = ['Urlaub', 'Überstundenabbau', 'Schulung', 'Sonstige Abwesenheit'];
function cleanAbsence(a) {
  const o = {
    uid: str(a.uid, 40) || crypto.randomUUID(),
    person: str(a.person, 80), art: ABS_ARTEN.includes(a.art) ? a.art : 'Urlaub',
    start: str(a.start, 10), end: str(a.end, 10), note: str(a.note, 500),
  };
  if (!o.person) throw new Error('Mitarbeiter fehlt');
  if (!DATE.test(o.start) || !DATE.test(o.end)) throw new Error('Von- oder Bis-Datum ungültig');
  if (o.end < o.start) throw new Error('„Bis“ liegt vor „Von“');
  return o;
}
function nextServiceNr() {
  const max = db.services.reduce((m, s) => Math.max(m, Number((s.nr || '').replace(/\D/g, '')) || 0), 1000);
  return 'S-' + (max + 1);
}

// ---------- HTTP ----------
function send(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((ok, fail) => {
    let b = ''; req.on('data', c => { b += c; if (b.length > 1e6) { fail(new Error('Anfrage zu groß')); req.destroy(); } });
    req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch { fail(new Error('Ungültiges JSON')); } });
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (p === '/api/data' && req.method === 'GET') return send(res, 200, db);
    if (p === '/api/health') return send(res, 200, { ok: true, version: db.version, dataFile: DATA_FILE, pid: process.pid });
    if (p === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify(db)}\n\n`);
      clients.add(res); req.on('close', () => clients.delete(res));
      return;
    }
    let m;
    if (p === '/api/projects' && req.method === 'POST') {
      const o = cleanProject(await readBody(req));
      const i = db.projects.findIndex(x => x.uid === o.uid);
      if (i >= 0) db.projects[i] = o; else db.projects.push(o);
      commit(); return send(res, 200, o);
    }
    if ((m = p.match(/^\/api\/projects\/([\w-]+)$/)) && req.method === 'DELETE') {
      db.projects = db.projects.filter(x => x.uid !== m[1]);
      db.services.forEach(s => { if (s.projekt === m[1]) s.projekt = ''; });
      commit(); return send(res, 200, { ok: true });
    }
    if (p === '/api/services' && req.method === 'POST') {
      const o = cleanService(await readBody(req));
      if (!o.nr) o.nr = nextServiceNr();
      const i = db.services.findIndex(x => x.uid === o.uid);
      if (i >= 0) db.services[i] = o; else db.services.push(o);
      if (!db.techs.includes(o.tech)) db.techs.push(o.tech);
      commit(); return send(res, 200, o);
    }
    if ((m = p.match(/^\/api\/services\/([\w-]+)$/)) && req.method === 'DELETE') {
      db.services = db.services.filter(x => x.uid !== m[1]);
      commit(); return send(res, 200, { ok: true });
    }
    if (p === '/api/absences' && req.method === 'POST') {
      const o = cleanAbsence(await readBody(req));
      const i = db.absences.findIndex(x => x.uid === o.uid);
      if (i >= 0) db.absences[i] = o; else db.absences.push(o);
      if (!db.employees.includes(o.person)) db.employees.push(o.person);
      commit(); return send(res, 200, o);
    }
    if ((m = p.match(/^\/api\/absences\/([\w-]+)$/)) && req.method === 'DELETE') {
      db.absences = db.absences.filter(x => x.uid !== m[1]);
      commit(); return send(res, 200, { ok: true });
    }
    if (p === '/api/employees' && req.method === 'PUT') {
      const b = await readBody(req);
      if (!Array.isArray(b.employees)) throw new Error('Liste fehlt');
      db.employees = [...new Set(b.employees.map(t => str(t, 80)).filter(Boolean))];
      commit(); return send(res, 200, db.employees);
    }
    if (p === '/api/techs' && req.method === 'PUT') {
      const b = await readBody(req);
      if (!Array.isArray(b.techs)) throw new Error('Liste fehlt');
      db.techs = [...new Set(b.techs.map(t => str(t, 80)).filter(Boolean))];
      commit(); return send(res, 200, db.techs);
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'Unbekannt' });

    // statische Dateien
    const file = path.normalize(path.join(PUBLIC, p === '/' ? 'index.html' : p));
    if (!file.startsWith(PUBLIC)) return send(res, 403, 'Verboten', 'text/plain');
    fs.readFile(file, (err, buf) => {
      if (err) return send(res, 404, 'Nicht gefunden', 'text/plain; charset=utf-8');
      send(res, 200, buf, MIME[path.extname(file)] || 'application/octet-stream');
    });
  } catch (e) {
    if (!res.headersSent) send(res, 400, { error: e.message });
  }
});

/* ---------- Nur EIN Server pro Datenordner ----------
   Zwei Server auf derselben Datendatei würden sich gegenseitig Änderungen überschreiben.  */
function healthOf(port) {
  return new Promise(ok => {
    const r = http.get({ host: '127.0.0.1', port, path: '/api/health', timeout: 3000 }, res => {
      let b = ''; res.on('data', c => { b += c; }); res.on('end', () => { try { ok(JSON.parse(b)); } catch { ok(null); } });
    });
    r.on('error', () => ok(null)); r.on('timeout', () => { r.destroy(); ok(null); });
  });
}
async function alreadyRunning() {
  let info; try { info = JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8')); } catch { return null; }
  try { process.kill(info.pid, 0); } catch { return null; }          // Prozess existiert nicht mehr
  const h = await healthOf(info.port);
  return h && h.dataFile === DATA_FILE ? info : null;
}
function releaseLock() {
  try { if (JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8')).pid === process.pid) fs.unlinkSync(LOCK_FILE); } catch {}
}
process.on('exit', releaseLock);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(sig, () => process.exit(0));

// Port belegt oder von Windows reserviert? -> automatisch den nächsten probieren
const PORTS = [...new Set([PORT, 8080, 8090, 8181, 8888, 9090, 3000, 5080, 18080, 28080, 38080])];
let attempt = 0;
function listen() {
  const port = PORTS[attempt];
  const onError = err => {
    server.removeListener('listening', onListening);
    if ((err.code === 'EACCES' || err.code === 'EADDRINUSE') && attempt < PORTS.length - 1) {
      console.log(`Port ${port} ist nicht verfügbar (${err.code === 'EACCES' ? 'von Windows gesperrt/reserviert' : 'bereits belegt'}) – versuche Port ${PORTS[attempt + 1]} …`);
      attempt++; listen();
    } else {
      console.error(`\nFEHLER: Server konnte nicht gestartet werden (${err.code}).\n${err.message}`);
      console.error('Tipp: In einstellungen.txt einen anderen PORT eintragen.');
      process.exit(1);
    }
  };
  const onListening = () => {
    server.removeListener('error', onError);
    fs.writeFileSync(path.join(DATA_DIR, 'port.txt'), String(port));   // wird von den Startskripten gelesen
    fs.writeFileSync(LOCK_FILE, JSON.stringify({ pid: process.pid, port, since: new Date().toISOString() }));
    console.log(`\nProjekt-Plantafel läuft.\n  Auf diesem PC:   http://localhost:${port}`);
    for (const list of Object.values(os.networkInterfaces()))
      for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Im Firmennetz:   http://${a.address}:${port}`);
    console.log(`  Daten:           ${DATA_FILE}\n  Sicherungen:     ${BACKUP_DIR}\n`);
  };
  server.once('error', onError);
  server.once('listening', onListening);
  server.listen(port, '0.0.0.0');
}

(async () => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const other = await alreadyRunning();
  if (other) {
    console.error(`\nDie Plantafel läuft bereits (Prozess ${other.pid}): http://localhost:${other.port}\nEin zweiter Server wird nicht gestartet, damit keine Daten verloren gehen.`);
    process.exit(2);
  }
  initData();
  listen();
})();
