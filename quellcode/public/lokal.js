'use strict';
/* =====================================================================
   Projekt-Plantafel – zentrale Variante ohne Server
   - Plantafel.html und plantafel.json liegen im selben Ordner auf einem zentralen Laufwerk
   - jeder öffnet die HTML-Datei über eine Verknüpfung (Edge/Chrome)
   - Speichern automatisch; Änderungen mehrerer Personen werden pro Eintrag zusammengeführt
   - Änderungen anderer werden alle 5 Sekunden nachgeladen
   - Passwortschutz (optional): ansehen darf jeder, ändern nur mit Passwort
   - Datei beim Start nicht lesbar  ->  es wird NIE gespeichert (rote Warnung)
   ===================================================================== */
const LOKAL = (() => {
  const L = {};
  const TEST_OPFS = /[?&]test-opfs\b/.test(location.search);   // nur für automatische Tests
  const FILE = 'plantafel.json', BK_DIR = 'Sicherungen', BK_MAX = 31;
  const POLL_MS = TEST_OPFS ? 1500 : 5000, SAVE_DELAY = 600, RETRY_MS = 10000, RELOCK_MIN = 15, ITER = 150000;
  let dir = null;            // Ordner auf dem Laufwerk
  let base = null;           // Stand der Datei beim letzten Laden/Speichern
  let baseText = null;       // genauer Dateiinhalt beim letzten Laden/Speichern (Inhalt statt Zeitstempel vergleichen)
  let guards = [];           // zuletzt gespeicherte Änderungen – Nachkontrolle gegen gleichzeitiges Überschreiben
  let started = false, blocked = false, blockReason = '';
  let saving = false, saveAgain = false, saveT = 0, state = 'init', stateInfo = '';
  let lastTouch = Date.now(), wrong = 0, parseFails = 0, readFails = 0;

  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2));
  const EMPTY = () => ({ version: 1, techs: [], employees: [], projects: [], services: [], absences: [] });
  const clone = x => JSON.parse(JSON.stringify(x));
  const content = d => JSON.stringify([d.techs, d.employees, d.projects, d.services, d.absences, d.schutz || null]);
  const todayStr = () => ds(localToday());
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  L.dirty = () => started && !blocked && !!base && content(DB) !== content(base);

  /* ---------- Pfad dieser Datei (zur Anzeige: in welchem Ordner liegen die Daten?) ---------- */
  const selfName = () => location.protocol === 'file:' ? decodeURIComponent(location.pathname.split('/').pop()) : '';
  function selfFolder() {
    if (location.protocol !== 'file:') return '';
    let p = decodeURIComponent(location.pathname);
    if (location.host) p = '//' + location.host + p;                 // \\server\freigabe\...
    p = p.replace(/^\/([A-Za-z]:)/, '$1').replace(/\//g, '\\');
    return p.slice(0, p.lastIndexOf('\\'));
  }

  /* ---------- IndexedDB: gewählten Ordner merken ---------- */
  function idb() {
    return new Promise((ok, fail) => {
      const r = indexedDB.open('plantafel-lokal', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
    });
  }
  async function idbDo(fn, rw) {
    const db = await idb();
    return new Promise((ok, fail) => {
      const tx = db.transaction('kv', rw ? 'readwrite' : 'readonly'), req = fn(tx.objectStore('kv'));
      tx.oncomplete = () => ok(req && req.result); tx.onerror = () => fail(tx.error);
    });
  }
  const idbGet = k => idbDo(s => s.get(k));
  const idbSet = (k, v) => idbDo(s => s.put(v, k), true);

  /* ---------- Prüfen & Vervollständigen (wie im Server) ---------- */
  function parse(text) {
    const d = JSON.parse(text);
    if (!d || !Array.isArray(d.projects)) throw new Error('Die Datei ist keine Plantafel-Datei');
    return d;
  }
  function normalize(d) {
    d.version ||= 1; d.techs ||= []; d.projects ||= []; d.services ||= []; d.absences ||= [];
    if (!Array.isArray(d.employees)) {
      const n = [...d.techs];
      d.projects.forEach(p => [p.pl, ...(p.team || [])].forEach(x => { if (x && !n.includes(x)) n.push(x); }));
      d.employees = n;
    }
    return d;
  }
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const str = (v, max = 300) => (v == null ? '' : String(v)).slice(0, max).trim();
  function cleanProject(p) {
    const o = {
      uid: str(p.uid, 40) || uid(), nr: str(p.nr, 30), name: str(p.name, 120), kunde: str(p.kunde, 120), ort: str(p.ort, 200),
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
      uid: str(s.uid, 40) || uid(), nr: str(s.nr, 30), art: str(s.art, 80) || 'Einsatz', kunde: str(s.kunde, 120), ort: str(s.ort, 200),
      tech: str(s.tech, 80), date: str(s.date, 10), days: Math.max(1, Math.min(60, Math.round(Number(s.days) || 1))),
      prio: s.prio === 'hoch' ? 'hoch' : 'normal', projekt: str(s.projekt, 40), note: str(s.note, 1000),
    };
    if (!o.kunde) throw new Error('Kunde fehlt');
    if (!DATE.test(o.date)) throw new Error('Datum ungültig');
    if (!o.tech) throw new Error('Techniker fehlt');
    return o;
  }
  const ABS_ARTEN = ['Urlaub', 'Überstundenabbau', 'Schulung', 'Sonstige Abwesenheit'];
  function cleanAbsence(a) {
    const o = { uid: str(a.uid, 40) || uid(), person: str(a.person, 80), art: ABS_ARTEN.includes(a.art) ? a.art : 'Urlaub',
      start: str(a.start, 10), end: str(a.end, 10), note: str(a.note, 500) };
    if (!o.person) throw new Error('Mitarbeiter fehlt');
    if (!DATE.test(o.start) || !DATE.test(o.end)) throw new Error('Von- oder Bis-Datum ungültig');
    if (o.end < o.start) throw new Error('„Bis“ liegt vor „Von“');
    return o;
  }
  const upsert = (arr, o) => { const i = arr.findIndex(x => x.uid === o.uid); if (i >= 0) arr[i] = o; else arr.push(o); };

  /* ---------- Änderungen ermitteln und zusammenführen (mehrere Personen) ---------- */
  const COLS = ['projects', 'services', 'absences'], LISTS = ['techs', 'employees'];
  // Was wurde lokal gegenüber dem Stand b geändert?
  function diff(b, l) {
    const ops = { col: {}, lists: {}, schutz: undefined, n: 0 };
    for (const k of COLS) {
      const bm = new Map(b[k].map(x => [x.uid, JSON.stringify(x)])), lm = new Map(l[k].map(x => [x.uid, x]));
      const up = [], del = [];
      for (const [u, x] of lm) if (bm.get(u) !== JSON.stringify(x)) up.push(clone(x));
      for (const u of bm.keys()) if (!lm.has(u)) del.push(u);
      ops.col[k] = { up, del }; ops.n += up.length + del.length;
    }
    for (const k of LISTS) {
      const same = JSON.stringify(b[k]) === JSON.stringify(l[k]);
      ops.lists[k] = same ? null : { add: l[k].filter(x => !b[k].includes(x)), rem: b[k].filter(x => !l[k].includes(x)), list: l[k].slice(), base: b[k].slice() };
      if (!same) ops.n++;
    }
    if (JSON.stringify(b.schutz || null) !== JSON.stringify(l.schutz || null)) { ops.schutz = l.schutz ? clone(l.schutz) : null; ops.n++; }
    return ops;
  }
  // Lokale Änderungen auf den aktuellen Stand r der Datei anwenden
  function apply(r, ops, b) {
    const out = clone(r), conflicts = [];
    for (const k of COLS) {
      const { up, del } = ops.col[k];
      for (const x of up) {
        const i = out[k].findIndex(y => y.uid === x.uid), bx = b[k].find(y => y.uid === x.uid);
        if (i >= 0 && bx && JSON.stringify(out[k][i]) !== JSON.stringify(bx) && JSON.stringify(out[k][i]) !== JSON.stringify(x))
          conflicts.push(x.name || x.kunde || x.person || x.nr || 'Eintrag');
        if (k === 'services' && !bx && out.services.some(s => s.uid !== x.uid && s.nr === x.nr))   // Einsatznummer schon vergeben
          x.nr = 'S-' + (out.services.reduce((m, s) => Math.max(m, Number((s.nr || '').replace(/\D/g, '')) || 0), 1000) + 1);
        if (i >= 0) out[k][i] = x; else out[k].push(x);
      }
      if (del.length) out[k] = out[k].filter(y => !del.includes(y.uid));
    }
    for (const k of LISTS) {
      const o = ops.lists[k]; if (!o) continue;
      if (JSON.stringify(out[k]) === JSON.stringify(o.base)) out[k] = o.list.slice();       // niemand sonst hat geändert
      else { out[k] = out[k].filter(x => !o.rem.includes(x)); for (const x of o.add) if (!out[k].includes(x)) out[k].push(x); }
    }
    if (ops.schutz !== undefined) { if (ops.schutz) out.schutz = ops.schutz; else delete out.schutz; }
    out.version = Math.max(r.version || 0, DB.version || 0) + 1; out.updated = new Date().toISOString();
    return { out, conflicts };
  }

  // Wurden eigene, gerade gespeicherte Änderungen von einer gleichzeitigen fremden Speicherung wieder
  // auf den alten Stand zurückgesetzt? Dann diese Änderungen erneut einspielen. (Bewusste spätere
  // Änderungen anderer erkennt man daran, dass der Eintrag NICHT dem alten Stand entspricht – die bleiben.)
  const GUARD_MS = 20000;
  function lostChanges(remote) {
    const lost = { col: {}, lists: {}, schutz: undefined, n: 0 }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    guards = guards.filter(g => Date.now() - g.t < GUARD_MS);
    for (const k of COLS) lost.col[k] = { up: [], del: [] };
    for (const g of guards) {
      for (const k of COLS) {
        for (const x of g.ops.col[k].up) {
          const r = remote[k].find(y => y.uid === x.uid), bx = g.base[k].find(y => y.uid === x.uid);
          if ((!r && !bx) || (r && bx && same(r, bx) && !same(r, x))) { lost.col[k].up.push(x); lost.n++; }
        }
        for (const u of g.ops.col[k].del) {
          const r = remote[k].find(y => y.uid === u), bx = g.base[k].find(y => y.uid === u);
          if (r && bx && same(r, bx)) { lost.col[k].del.push(u); lost.n++; }
        }
      }
      for (const k of LISTS) {
        const o = g.ops.lists[k]; if (!o) continue;
        const add = o.add.filter(x => !remote[k].includes(x)), rem = o.rem.filter(x => remote[k].includes(x));
        if (add.length || rem.length) { lost.lists[k] = { add, rem, list: o.list, base: null }; lost.n++; }
      }
      if (g.ops.schutz !== undefined && same(remote.schutz || null, g.base.schutz || null)) { lost.schutz = g.ops.schutz; lost.n++; }
    }
    return lost;
  }

  /* ---------- Passwortschutz ---------- */
  const b64e = u8 => btoa(String.fromCharCode(...u8));
  const b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function hashPw(pw, salt, iter) {
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64d(salt), iterations: iter }, key, 256);
    return b64e(new Uint8Array(bits));
  }
  const prot = () => !!(started && DB && DB.schutz && DB.schutz.aktiv);
  L.protectionActive = prot;
  async function verify(pw) {
    if (wrong) await sleep(Math.min(8000, 500 * 2 ** wrong));          // Bremse gegen Durchprobieren
    const ok = (await hashPw(pw, DB.schutz.salt, DB.schutz.iter)) === DB.schutz.hash;
    wrong = ok ? 0 : wrong + 1;
    return ok;
  }
  async function newProtection(pw) {
    const salt = b64e(crypto.getRandomValues(new Uint8Array(16)));
    return { aktiv: true, salt, iter: ITER, hash: await hashPw(pw, salt, ITER), seit: new Date().toISOString() };
  }
  // Fenster mit Passwortfeldern; validate liefert Fehlertext oder null
  function pwDialog({ title, text, fields, okLabel, validate }) {
    return new Promise(done => {
      const d = document.createElement('dialog'); d.className = 'ask';
      d.innerHTML = `<h2>${esc(title)}</h2><div class="asktext">${text}</div>
        <div class="fg" style="grid-template-columns:1fr;margin-top:10px">${fields.map(f => typeof f === 'string' ? { label: f, type: 'password' } : f).map(f => `<label>${esc(f.label)}<input type="${f.type}" autocomplete="${f.type === 'password' ? 'new-password' : 'name'}"></label>`).join('')}</div>
        <div class="err"></div><div class="actions"><span class="sp"></span><button type="button" class="btn" data-x>Abbrechen</button><button type="button" class="btn pri" data-ok>${esc(okLabel)}</button></div>`;
      document.body.appendChild(d);
      const inputs = [...d.querySelectorAll('input')], err = d.querySelector('.err'), okBtn = d.querySelector('[data-ok]');
      const end = v => { d.close(); d.remove(); done(v); };
      const go = async () => {
        okBtn.disabled = true; err.textContent = 'Wird geprüft …';
        const vals = inputs.map(i => i.value), e = validate ? await validate(vals) : null;
        okBtn.disabled = false;
        if (e) { err.textContent = e; inputs.forEach(i => { if (i.type === 'password') i.value = ''; }); inputs[0].focus(); return; }
        end(vals);
      };
      d.querySelector('[data-x]').onclick = () => end(null);
      d.oncancel = e => { e.preventDefault(); end(null); };
      okBtn.onclick = go;
      inputs.forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }));
      d.showModal(); inputs[0].focus();
    });
  }
  /* ---------- Immer nur EINE Person bearbeitet – alle anderen sehen zu ---------- */
  const LOCK_FILE = 'bearbeitung.json';
  const BEAT_MS = TEST_OPFS ? 1500 : 10000, STALE_MS = TEST_OPFS ? 6000 : 35000;
  const myId = (() => { try { let v = sessionStorage.getItem('plantafel-tab'); if (!v) { v = uid(); sessionStorage.setItem('plantafel-tab', v); } return v; } catch { return uid(); } })();
  let editing = false, editSince = null, holder = null, newerData = '';
  const myName = () => { try { return localStorage.getItem('plantafel-name') || ''; } catch { return ''; } };
  L.editing = () => editing;
  const fresh = l => !!(l && l.id && Date.now() - l.beat < STALE_MS);
  async function readLock() {
    try { const l = JSON.parse(await (await (await dir.getFileHandle(LOCK_FILE)).getFile()).text()); return l && l.id ? l : null; }
    catch (e) { if (e.name === 'NotFoundError' || e instanceof SyntaxError) return null; throw e; }
  }
  const writeLock = o => writeFs(LOCK_FILE, JSON.stringify(o));
  async function acquire(force) {
    const l = await readLock();
    if (fresh(l) && l.id !== myId && !force) return { ok: false, holder: l };
    await writeLock({ id: myId, name: myName(), since: new Date().toISOString(), beat: Date.now(), app: VERSION });
    await sleep(TEST_OPFS ? 300 : 700);                     // wollen zwei gleichzeitig: wer zuletzt schrieb, gewinnt
    const c = await readLock();
    return c && c.id === myId ? { ok: true } : { ok: false, holder: c };
  }
  async function release() { try { const l = await readLock(); if (l && l.id === myId) await writeLock({ id: null, frei: true, beat: 0 }); } catch {} }
  const timeOf = iso => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  L.statusText = () => editing ? `✏️ Sie bearbeiten seit ${timeOf(editSince)} Uhr – alle anderen sehen zu`
    : holder ? `👁 Nur Ansicht – ${holder.name || 'jemand'} bearbeitet seit ${timeOf(holder.since)} Uhr`
    : '👁 Nur Ansicht – niemand bearbeitet gerade';
  async function askName() {
    if (myName()) return true;
    const r = await pwDialog({ title: 'Ihr Name', okLabel: 'Weiter', text: 'Wird den anderen angezeigt, solange Sie bearbeiten.',
      fields: [{ label: 'Name', type: 'text' }], validate: async ([n]) => n.trim().length < 2 ? 'Bitte einen Namen eingeben.' : null });
    if (!r) return false;
    try { localStorage.setItem('plantafel-name', r[0].trim().slice(0, 40)); } catch {}
    return true;
  }
  L.requestEdit = async () => {
    if (editing) return true;
    if (!started || blocked) { toast(blocked ? 'Bearbeiten nicht möglich – ' + blockReason : 'Die Plantafel ist noch nicht geöffnet', { err: true }); return false; }
    if (newerData) { toast(`Bearbeiten nicht möglich: Die Daten stammen von Version ${newerData} – bitte die aktuelle Plantafel.html verwenden.`, { err: true }); return false; }
    if (prot()) {
      const p = await pwDialog({ title: 'Bearbeiten – Passwort', okLabel: 'Bearbeiten', fields: ['Passwort'],
        text: 'Die Plantafel ist schreibgeschützt. Ansehen kann jeder – zum Ändern bitte das Passwort eingeben.',
        validate: async ([x]) => (await verify(x)) ? null : 'Falsches Passwort.' });
      if (!p) return false;
    }
    if (!(await askName())) return false;
    let r;
    try { r = await acquire(false); } catch (e) { toast('Laufwerk nicht erreichbar: ' + e.message, { err: true }); return false; }
    if (!r.ok && r.holder) {
      const h = r.holder, n = esc(h.name || 'Jemand');
      const a = await askDialog({ title: 'Wird gerade bearbeitet', html: true,
        text: `<p><b>${n}</b> bearbeitet die Plantafel seit ${timeOf(h.since)} Uhr. Es kann immer nur eine Person gleichzeitig bearbeiten – Sie sehen alle Änderungen automatisch.</p>
               <p>Nur übernehmen, wenn ${n} nicht mehr am Platz ist. Bereits gemachte Änderungen bleiben erhalten.</p>`,
        buttons: [{ label: 'Bearbeitung übernehmen', value: 'force', cls: 'danger' }, { label: 'Nur ansehen', value: 'no', cls: 'pri', cancel: true }] });
      if (a !== 'force') return false;
      try { r = await acquire(true); } catch (e) { toast('Laufwerk nicht erreichbar: ' + e.message, { err: true }); return false; }
    }
    if (!r.ok) { toast('Jemand anderes hat gerade mit dem Bearbeiten begonnen.', { err: true }); return false; }
    await poll(true);                                          // neuesten Stand laden, bevor bearbeitet wird
    editing = true; holder = null; editSince = new Date().toISOString(); lastTouch = Date.now();
    hideTip(); updateButtons(); render(); indicator();
    toast(`✏️ Sie bearbeiten jetzt – alle anderen sehen zu. Zum Beenden ✅ klicken (automatisch nach ${RELOCK_MIN} Min. ohne Bedienung).`);
    return true;
  };
  L.endEdit = async (why) => {
    if (!editing) return;
    await L.save();
    editing = false; editSince = null; await release();
    hideTip(); updateButtons(); render(); indicator();
    toast(why || '✅ Bearbeitung beendet – jetzt kann jemand anderes bearbeiten');
  };
  ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => { lastTouch = Date.now(); }, true));
  // Herzschlag: Sperre lebendig halten, Übernahme durch andere erkennen, nach Inaktivität beenden
  setInterval(async () => {
    if (!editing) return;
    if (Date.now() - lastTouch > RELOCK_MIN * 60000 && !document.querySelector('dialog[open]')) { L.endEdit('✅ Bearbeitung automatisch beendet (keine Bedienung) – nur noch Ansicht'); return; }
    try {
      const l = await readLock();
      if (l && l.id !== myId && fresh(l)) {
        editing = false; editSince = null; holder = l;
        if (L.dirty()) await flush();                          // letzte eigene Änderungen noch sichern
        hideTip(); updateButtons(); render(); indicator();
        toast(`👁 ${l.name || 'Jemand'} hat die Bearbeitung übernommen – Sie sehen jetzt zu.`, { err: true });
      } else await writeLock({ id: myId, name: myName(), since: editSince, beat: Date.now(), app: VERSION });
    } catch {}
  }, BEAT_MS);
  window.addEventListener('pagehide', () => { if (editing) release(); });
  async function needEdit() { return editing || await L.requestEdit(); }

  async function protActivate() {
    if (prot() || !(await needEdit())) return;
    const r = await pwDialog({ title: 'Passwortschutz aktivieren', okLabel: 'Schutz aktivieren',
      fields: ['Neues Passwort (mindestens 6 Zeichen)', 'Passwort wiederholen'],
      text: `Danach kann jeder die Plantafel <b>ansehen</b>, aber nur mit diesem Passwort <b>bearbeiten</b>.
        Ausschalten oder ändern kann den Schutz nur, wer das Passwort kennt.<br><br>
        <b>Passwort gut aufbewahren</b> – es kann nicht wiederhergestellt werden.`,
      validate: async ([a, b]) => a.length < 6 ? 'Mindestens 6 Zeichen.' : a !== b ? 'Die beiden Eingaben stimmen nicht überein.' : null });
    if (!r) return;
    DB.schutz = await newProtection(r[0]);
    changed(true); updateButtons(); render(); renderSettingsSoon();
    toast('🔑 Passwortschutz aktiviert');
  }
  async function protChange() {
    if (!(await needEdit())) return;
    const r = await pwDialog({ title: 'Passwort ändern', okLabel: 'Passwort ändern',
      fields: ['Bisheriges Passwort', 'Neues Passwort (mindestens 6 Zeichen)', 'Neues Passwort wiederholen'], text: '',
      validate: async ([o, a, b]) => !(await verify(o)) ? 'Das bisherige Passwort ist falsch.' : a.length < 6 ? 'Das neue Passwort braucht mindestens 6 Zeichen.' : a !== b ? 'Die neuen Passwörter stimmen nicht überein.' : null });
    if (!r) return;
    DB.schutz = await newProtection(r[1]);
    changed(true); renderSettingsSoon(); toast('🔑 Passwort geändert');
  }
  async function protOff() {
    if (!(await needEdit())) return;
    const r = await pwDialog({ title: 'Passwortschutz ausschalten', okLabel: 'Schutz ausschalten', fields: ['Passwort'],
      text: 'Danach kann wieder jeder die Plantafel bearbeiten (immer nur eine Person gleichzeitig).',
      validate: async ([p]) => (await verify(p)) ? null : 'Falsches Passwort – der Schutz bleibt aktiv.' });
    if (!r) return;
    delete DB.schutz;
    changed(true); updateButtons(); render(); renderSettingsSoon(); toast('Passwortschutz ausgeschaltet');
  }

  /* ---------- Ersatz für die Server-Schnittstelle ---------- */
  L.api = async (method, url, body) => {
    if (method === 'GET' && url === '/api/data') return DB;
    if (!started) throw new Error('Die Plantafel ist noch nicht geöffnet');
    if (blocked) throw new Error('Bearbeiten nicht möglich – ' + blockReason);
    if (!editing) throw new Error('Nur Ansicht – zum Bearbeiten oben ✏️ anklicken');
    let m, out;
    if (url === '/api/projects' && method === 'POST') { out = cleanProject(body); upsert(DB.projects, out); }
    else if ((m = url.match(/^\/api\/projects\/(.+)$/)) && method === 'DELETE') {
      DB.projects = DB.projects.filter(x => x.uid !== m[1]); DB.services.forEach(s => { if (s.projekt === m[1]) s.projekt = ''; }); out = { ok: true };
    }
    else if (url === '/api/services' && method === 'POST') {
      out = cleanService(body);
      if (!out.nr) out.nr = 'S-' + (DB.services.reduce((x, s) => Math.max(x, Number((s.nr || '').replace(/\D/g, '')) || 0), 1000) + 1);
      upsert(DB.services, out); if (!DB.techs.includes(out.tech)) DB.techs.push(out.tech);
    }
    else if ((m = url.match(/^\/api\/services\/(.+)$/)) && method === 'DELETE') { DB.services = DB.services.filter(x => x.uid !== m[1]); out = { ok: true }; }
    else if (url === '/api/absences' && method === 'POST') {
      out = cleanAbsence(body); upsert(DB.absences, out); if (!DB.employees.includes(out.person)) DB.employees.push(out.person);
    }
    else if ((m = url.match(/^\/api\/absences\/(.+)$/)) && method === 'DELETE') { DB.absences = DB.absences.filter(x => x.uid !== m[1]); out = { ok: true }; }
    else if (url === '/api/techs' && method === 'PUT') { DB.techs = [...new Set(body.techs.map(t => str(t, 80)).filter(Boolean))]; out = DB.techs; }
    else if (url === '/api/employees' && method === 'PUT') { DB.employees = [...new Set(body.employees.map(t => str(t, 80)).filter(Boolean))]; out = DB.employees; }
    else throw new Error('Unbekannte Aktion');
    DB.version = (DB.version || 0) + 1; DB.updated = new Date().toISOString();
    setTimeout(() => changed(), 0);
    return clone(out);
  };

  /* ---------- Anzeige oben rechts ---------- */
  function setState(s, info = '') { state = s; stateInfo = info; indicator(); }
  function indicator() {
    const b = $('#saveBtn'); if (!b) return;
    b.hidden = false;
    const t = { init: 'Öffnen …', ok: 'Gespeichert', pending: 'Speichert …', saving: 'Speichert …', error: 'Nicht gespeichert!', offline: 'Laufwerk fehlt', blocked: 'Gesperrt' };
    const s = blocked ? 'blocked' : (state === 'ok' && L.dirty()) ? 'pending' : state;
    if (started && !blocked && !editing && !L.dirty() && (s === 'ok' || s === 'init')) {
      b.lastChild.textContent = holder ? `👁 ${holder.name || 'Jemand'} bearbeitet` : '👁 Ansicht';
      b.classList.remove('dirty', 'blocked'); b.classList.add('view'); b.title = L.statusText(); return;
    }
    b.classList.remove('view');
    b.lastChild.textContent = t[s] || s;
    b.classList.toggle('dirty', s === 'pending' || s === 'saving');
    b.classList.toggle('blocked', ['error', 'offline', 'blocked'].includes(s));
    b.title = blocked ? 'Speichern gesperrt: ' + blockReason
      : s === 'error' ? 'Speichern fehlgeschlagen (' + stateInfo + ') – neuer Versuch läuft automatisch. Klicken = jetzt erneut versuchen.'
      : s === 'offline' ? 'Das Laufwerk ist gerade nicht erreichbar – Änderungen werden gespeichert, sobald es wieder da ist.'
      : 'Speichert automatisch' + (dir ? ` · Ordner „${dir.name}“` : '');
  }
  function warn(htmlText) { const w = $('#lokalWarn'); if (!htmlText) { w.hidden = true; return; } w.innerHTML = htmlText; w.hidden = false; }
  function block(reason, html) {
    blocked = true; blockReason = reason; clearTimeout(saveT);
    warn(html || `⚠ ${esc(reason)}<br><small>Zum Schutz der Daten wird nichts gespeichert. Unter ⚙ Einstellungen eine Sicherung wiederherstellen.</small>`);
    indicator();
  }

  /* ---------- Notfall-Kopie ungespeicherter Änderungen (falls Laufwerk weg/Browser abstürzt) ---------- */
  const notKey = () => 'plantafel-notfall:' + (dir ? dir.name : '');
  let notT;
  function changed(now) {
    indicator();
    clearTimeout(notT);
    notT = setTimeout(() => {
      try { if (L.dirty()) localStorage.setItem(notKey(), JSON.stringify({ ts: Date.now(), base, data: DB })); } catch {}
    }, 300);
    scheduleSave(now ? 0 : SAVE_DELAY);
  }
  function scheduleSave(ms) { clearTimeout(saveT); saveT = setTimeout(flush, ms); }

  /* ---------- Ordner & Datei ---------- */
  async function perm(ask) {
    if (!dir.queryPermission) return true;
    if (await dir.queryPermission({ mode: 'readwrite' }) === 'granted') return true;
    return ask && await dir.requestPermission({ mode: 'readwrite' }) === 'granted';
  }
  async function readFsFile() {
    try { const fh = await dir.getFileHandle(FILE); const f = await fh.getFile(); return { text: await f.text(), time: f.lastModified }; }
    catch (e) { if (e.name === 'NotFoundError') return null; throw e; }
  }
  async function writeFs(name, text, sub) {
    const d = sub ? await dir.getDirectoryHandle(sub, { create: true }) : dir;
    const fh = await d.getFileHandle(name, { create: true });
    const w = await fh.createWritable();            // Datei wird erst beim close() ersetzt – nie halb geschrieben
    await w.write(text); await w.close();
  }
  // Tagessicherung: Stand VOR der ersten Änderung des Tages (egal von wem), die letzten 31
  async function dailyBackup(prevText) {
    const name = `plantafel-${todayStr()}.json`;
    const sub = await dir.getDirectoryHandle(BK_DIR, { create: true });
    try { await sub.getFileHandle(name); return; } catch (e) { if (e.name !== 'NotFoundError') throw e; }
    await writeFs(name, prevText, BK_DIR);
    const names = [];
    for await (const n of sub.keys()) if (/^plantafel-\d{4}-\d{2}-\d{2}\.json$/.test(n)) names.push(n);
    names.sort(); while (names.length > BK_MAX) await sub.removeEntry(names.shift());
  }
  async function listBackups() {
    const out = [];
    try {
      const sub = await dir.getDirectoryHandle(BK_DIR);
      for await (const [n, h] of sub.entries()) if (/^plantafel-\d{4}-\d{2}-\d{2}\.json$/.test(n)) out.push({ name: n, read: async () => (await h.getFile()).text() });
    } catch {}
    return out.sort((a, b) => b.name.localeCompare(a.name));
  }

  /* ---------- Speichern (automatisch) mit Zusammenführen ---------- */
  async function flush() {
    if (!started || blocked) return;
    if (saving) { saveAgain = true; return; }
    if (!L.dirty()) { if (state !== 'offline') setState('ok'); return; }
    saving = true; setState('saving');
    try {
      if (!(await perm(true))) throw new Error('kein Schreibzugriff auf den Ordner');
      const local = clone(DB), b = base, ops = diff(b, local);
      let done = false, conflicts = [];
      for (let attempt = 0; attempt < 5 && !done; attempt++) {
        const cur = await readFsFile();
        let merged;
        if (!cur || cur.text === baseText) merged = local;                  // niemand sonst hat gespeichert
        else {
          let remote;
          try { remote = normalize(parse(cur.text)); }
          catch (e) { block('Die Datei auf dem Laufwerk ist nicht lesbar (' + e.message + ')'); return; }
          ({ out: merged, conflicts } = apply(remote, ops, b));
          const lost = lostChanges(remote);
          if (lost.n) merged = apply(merged, lost, remote).out;
        }
        if (cur) await dailyBackup(cur.text);
        merged.app = VERSION;                                               // mit welcher Version gespeichert
        const text = JSON.stringify(merged, null, 2);
        await writeFs(FILE, text);
        const after = await readFsFile();                                   // prüfen: ist unser Stand angekommen?
        if (after && after.text === text) {
          baseText = text; base = merged; done = true;
          guards.push({ ops, base: b, t: Date.now() });
          const pending = diff(local, DB);                                  // während des Speicherns weiter bearbeitet?
          DB = pending.n ? apply(merged, pending, local).out : clone(merged);
          if (content(merged) !== content(local)) render();
        } else await sleep(150 + Math.random() * 400);                      // gleichzeitig hat jemand gespeichert → erneut
      }
      if (!done) throw new Error('die Datei wird gerade von anderen gespeichert');
      if (conflicts.length) toast(`Hinweis: „${conflicts.slice(0, 3).join('“, „')}“ wurde gleichzeitig auch von jemand anderem geändert – Ihre Version wurde übernommen.`);
      try { if (!L.dirty()) localStorage.removeItem(notKey()); } catch {}
      readFails = 0; setState('ok');
    } catch (e) {
      setState(/NotFound|NotReadable|network|InvalidState/i.test(e.name + e.message) ? 'offline' : 'error', e.message);
      scheduleSave(RETRY_MS);
    } finally {
      saving = false; updateButtons();
      if (saveAgain || L.dirty()) { saveAgain = false; if (!blocked && state === 'ok') scheduleSave(SAVE_DELAY); }
    }
  }
  L.save = async () => { clearTimeout(saveT); await flush(); return !L.dirty(); };

  /* ---------- Änderungen anderer nachladen ---------- */
  // Daten von einer neueren Plantafel-Version? Dann nicht bearbeiten (sonst könnten neue Angaben verloren gehen)
  const verNum = v => String(v || '0').split('.').map(Number).reduce((a, x) => a * 1000 + (x || 0), 0);
  function checkVersion(d) {
    const nv = d && d.app && verNum(d.app) > verNum(VERSION) ? d.app : '';
    if (nv === newerData) return;
    newerData = nv;
    if (nv) { warn(`⚠ Diese Plantafel.html (Version ${esc(VERSION)}) ist älter als die Daten (Version ${esc(nv)}).<br><small>Bitte die aktuelle Plantafel.html vom Laufwerk verwenden. Ansehen geht weiter, Bearbeiten ist gesperrt.</small>`); if (editing) L.endEdit(); }
    else if (!blocked) warn('');
  }
  async function poll(force) {
    if (!started || saving || !dir) return;
    if (!editing) {
      try {
        const l = await readLock(), nh = fresh(l) && l.id !== myId ? l : null;
        if ((nh && nh.id + nh.since) !== (holder && holder.id + holder.since)) { holder = nh; updateButtons(); indicator(); }
      } catch {}
    }
    let f;
    try { f = await readFsFile(); readFails = 0; if (state === 'offline') { setState('ok'); if (L.dirty()) scheduleSave(0); } }
    catch (e) { if (++readFails >= 2) setState('offline', e.message); return; }
    if (!f || f.text === baseText) return;
    let remote;
    try { remote = normalize(parse(f.text)); parseFails = 0; }
    catch (e) { if (++parseFails >= 3 && !blocked) block('Die Datei auf dem Laufwerk ist nicht lesbar (' + e.message + ')'); return; }
    if (blocked) { blocked = false; blockReason = ''; warn(''); }          // Datei wurde repariert
    if (L.dirty()) { scheduleSave(0); return; }                             // eigene Änderungen → beim Speichern zusammenführen
    const wasProt = prot();
    const lost = lostChanges(remote);
    baseText = f.text; base = remote; DB = clone(remote);
    if (lost.n) { DB = apply(remote, lost, remote).out; scheduleSave(0); }   // eigene Änderung wurde überschrieben → erneut speichern
    checkVersion(remote);
    render(); updateButtons(); indicator();
    if (prot() && !wasProt) toast('🔑 Der Passwortschutz wurde eingeschaltet – Bearbeiten nur noch mit Passwort');
  }
  setInterval(poll, POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });

  /* ---------- Laden ---------- */
  async function load() {
    blocked = false; blockReason = ''; warn('');
    let f;
    try { f = await readFsFile(); }
    catch (e) { started = true; block('Das Laufwerk bzw. die Datei ist nicht erreichbar (' + e.message + ')', `⚠ Das Laufwerk bzw. die Plantafel-Datei ist nicht erreichbar.<br><small>${esc(e.message)} – Netzwerk prüfen und die Seite neu laden (F5).</small>`); render(); return; }
    let data = null, neu = !f;
    if (f) {
      try { data = normalize(parse(f.text)); baseText = f.text; }
      catch (e) { DB = EMPTY(); started = true; block('Die Plantafel-Datei ist nicht lesbar (' + e.message + ')'); render(); return; }
    } else {
      const demo = await askDialog({ title: 'Neue Plantafel',
        text: `Im Ordner „${dir.name}“ gibt es noch keine Plantafel-Daten (${FILE}). Wie soll begonnen werden?`, closable: false,
        buttons: [{ label: 'Mit Beispieldaten', value: true }, { label: 'Leer beginnen', value: false, cls: 'pri' }] });
      data = demo ? demoData() : EMPTY();
    }
    DB = data; base = neu ? normalize(EMPTY()) : clone(data); started = true;
    checkVersion(data);
    try { const l = await readLock(); if (l && l.id === myId) await release(); } catch {}   // nach Neuladen: eigene alte Sperre freigeben
    if (neu) await L.requestEdit();                                             // wer neu anlegt, bearbeitet zuerst
    await notfallCheck();
    render(); updateButtons(); setState('ok');
    if (L.dirty()) scheduleSave(0);
  }
  // Nicht gespeicherte Änderungen vom letzten Mal (z. B. Laufwerk war weg) wieder einspielen
  async function notfallCheck() {
    let n = null; try { n = JSON.parse(localStorage.getItem(notKey()) || 'null'); } catch {}
    if (!n || !n.base || !n.data) return;
    const ops = diff(normalize(n.base), normalize(n.data));
    if (!ops.n) { localStorage.removeItem(notKey()); return; }
    const d = new Date(n.ts);
    const yes = await askDialog({ title: 'Nicht gespeicherte Änderungen gefunden', closable: false,
      text: `Am ${d.toLocaleDateString('de-DE')} um ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr konnten ${ops.n} Änderung(en) nicht mehr gespeichert werden (z. B. weil das Laufwerk nicht erreichbar war). Jetzt übernehmen? Änderungen anderer bleiben dabei erhalten.`,
      buttons: [{ label: 'Verwerfen', value: false }, { label: 'Übernehmen', value: true, cls: 'pri' }] });
    if (!yes) { localStorage.removeItem(notKey()); return; }
    if (!(await L.requestEdit())) { toast('Ohne Bearbeiten-Recht können die Änderungen nicht übernommen werden – sie bleiben für den nächsten Start gespeichert.', { err: true }); return; }
    DB = apply(DB, ops, normalize(n.base)).out;
  }

  /* ---------- Start: Ordner auf dem Laufwerk ---------- */
  function startDialog(kind) {
    const where = selfFolder();
    const html = kind === 'reopen'
      ? `<p>Die Plantafel-Daten liegen im Ordner <b>„${esc(dir.name)}“</b>. Der Browser fragt aus Sicherheitsgründen nach der Erlaubnis, dort Dateien zu bearbeiten (Tipp: „Bei jedem Besuch zulassen“ wählen, falls angeboten).</p>`
      : `<p>Die Daten der Plantafel liegen zentral im selben Ordner wie diese Datei${where ? `:<br><b>${esc(where)}</b>` : '.'}</p>
         <p>Bitte diesen Ordner <b>einmal auswählen</b> und anschließend <b>„Dateien bearbeiten zulassen“</b> bestätigen. Danach merkt sich der Browser den Ordner.</p>`;
    const buttons = kind === 'reopen'
      ? [{ label: 'Anderen Ordner wählen …', value: 'pick' }, { label: 'Öffnen', value: 'open', cls: 'pri' }]
      : [{ label: 'Ordner wählen …', value: 'pick', cls: 'pri' }];
    return askDialog({ title: kind === 'reopen' ? 'Plantafel öffnen' : 'Plantafel einrichten', text: html, html: true, buttons, closable: false });
  }
  async function pickFolder() {
    let h;
    try { h = await window.showDirectoryPicker({ id: 'plantafel', mode: 'readwrite' }); }
    catch (e) { if (e.name !== 'AbortError') toast('Ordner konnte nicht geöffnet werden: ' + e.message, { err: true }); return false; }
    const self = selfName();
    if (self && !/\.json$/i.test(self)) {
      let has = false; try { await h.getFileHandle(self); has = true; } catch {}
      if (!has) {
        const go = await askDialog({ title: 'Richtiger Ordner?', closable: false,
          text: `Im Ordner „${h.name}“ liegt nicht die Datei „${self}“. Damit alle mit denselben Daten arbeiten, bitte den Ordner wählen, in dem diese Datei liegt:\n${selfFolder()}`,
          buttons: [{ label: 'Trotzdem diesen Ordner', value: true }, { label: 'Anderen Ordner wählen', value: false, cls: 'pri' }] });
        if (!go) return false;
      }
    }
    dir = h;
    try { await idbSet('ordner', h); } catch {}
    return true;
  }
  L.start = async () => {
    $('#live').hidden = true; indicator();
    try {
      if (TEST_OPFS && navigator.storage && navigator.storage.getDirectory) { dir = await navigator.storage.getDirectory(); return await load(); }
      if (!window.showDirectoryPicker) {
        started = true;
        block('Dieser Browser kann nicht auf das Laufwerk zugreifen',
          '⚠ Bitte die Plantafel mit <b>Microsoft Edge</b> oder <b>Google Chrome</b> öffnen.<br><small>Dieser Browser kann nicht auf Dateien im Netzwerkordner zugreifen.</small>');
        render(); return;
      }
      let h = null; try { h = await idbGet('ordner'); } catch {}
      if (h) {
        dir = h;
        if (await perm(false)) return await load();
        for (;;) {
          const a = await startDialog('reopen');
          if (a === 'open' && await perm(true)) return await load();
          if (a === 'pick' && await pickFolder()) return await load();
        }
      }
      for (;;) { if (await startDialog('first') === 'pick' && await pickFolder()) return await load(); }
    } catch (e) { started = true; block('Die Plantafel konnte nicht gestartet werden: ' + e.message); }
  };

  /* ---------- Einstellungen: Passwortschutz, Speicherort, Export/Import, Sicherungen ---------- */
  function renderSettingsSoon() { if ($('#dlgSet').open) L.renderSettings(); }
  L.renderSettings = async () => {
    $('#serverExport').hidden = true;
    const hint = $('#formSet p.mut');
    if (hint) hint.textContent = 'Techniker- und Mitarbeiterliste gelten für alle. Inaktivität und „Sperre beim Start“ gelten nur für diesen PC.';
    const box = $('#lokalSet'); box.hidden = false;
    const ls = $('#formSet [name=lockStart]'); if (ls) ls.closest('label').hidden = true;   // zentral: Ansicht ist Standard
    const p = prot(), s = DB.schutz;
    box.innerHTML = `<div class="lokalbox"><h3>🔑 Passwortschutz</h3>
        <div class="row2">${p ? `<b style="color:#22c55e">Aktiv</b> seit ${new Date(s.seit).toLocaleDateString('de-DE')} – ansehen kann jeder, ändern nur mit Passwort.`
          : '<b>Aus</b> – jeder, der die Plantafel öffnet, kann ändern.'}<span class="sp"></span>
          ${p ? '<button type="button" class="btn sm" id="pwChange">Passwort ändern …</button><button type="button" class="btn sm danger" id="pwOff">Schutz ausschalten …</button>'
              : '<button type="button" class="btn sm pri" id="pwOn">Passwortschutz aktivieren …</button>'}</div></div>
      <div class="lokalbox" style="margin-top:10px"><h3>Bearbeiten</h3>
        <div class="row2">${esc(L.statusText())}<span class="sp"></span>Ihr Name: <b>${esc(myName() || '–')}</b>
          <button type="button" class="btn sm" id="nameChg">Ändern …</button></div></div>
      <div class="lokalbox" style="margin-top:10px"><h3>Speicherort &amp; Sicherungen</h3>
        <div class="row2">Daten: <b>${dir ? 'Ordner „' + esc(dir.name) + '“' : '–'}</b> · Datei <i>${FILE}</i> · speichert automatisch
          <span class="sp"></span>${window.showDirectoryPicker && !TEST_OPFS ? '<button type="button" class="btn sm" id="lkFolder">Anderen Ordner wählen …</button>' : ''}</div>
        <div class="row2"><button type="button" class="btn sm" id="lkExport">Exportieren (Datei herunterladen)</button>
          <button type="button" class="btn sm" id="lkImport">Importieren …</button><input type="file" id="lkFile" accept=".json,application/json" hidden></div>
        <div class="mut">Tägliche Sicherungen im Unterordner „${BK_DIR}“ (Stand vor der ersten Änderung des Tages, die letzten ${BK_MAX}):</div>
        <div class="bklist" id="lkList"><div class="bkrow mut">wird geladen …</div></div></div>`;
    const on = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
    on('nameChg', async () => { try { localStorage.removeItem('plantafel-name'); } catch {} if (await askName()) L.renderSettings(); });
    on('pwOn', protActivate); on('pwChange', protChange); on('pwOff', protOff);
    on('lkExport', () => {
      const a = document.createElement('a');
      const exp = clone(DB); delete exp.schutz;          // Export ohne Passwortdaten
      a.href = URL.createObjectURL(new Blob([JSON.stringify(exp, null, 2)], { type: 'application/json' }));
      a.download = `plantafel-export-${todayStr()}.json`; document.body.appendChild(a); a.click(); a.remove();
    });
    on('lkImport', async () => { if (!blocked && !(await needEdit())) return; $('#lkFile').click(); });
    $('#lkFile').onchange = async e => { const f = e.target.files[0]; if (f) await useData(await f.text(), 'Datei „' + f.name + '“'); e.target.value = ''; };
    on('lkFolder', async () => { await L.save(); if (await pickFolder()) { $('#dlgSet').close(); started = false; await load(); } });
    const list = await listBackups(), el = $('#lkList'); if (!el) return;
    el.innerHTML = list.length ? '' : '<div class="bkrow mut">Noch keine Sicherungen vorhanden.</div>';
    list.forEach(b => {
      const r = document.createElement('div'); r.className = 'bkrow';
      const d = b.name.match(/(\d{4})-(\d{2})-(\d{2})/);
      r.innerHTML = `<span>Sicherung vom <b>${d[3]}.${d[2]}.${d[1]}</b></span><span class="sp"></span>`;
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn sm'; btn.textContent = 'Wiederherstellen';
      btn.onclick = async () => { if (!blocked && !(await needEdit())) return; useData(await b.read(), `Sicherung vom ${d[3]}.${d[2]}.${d[1]}`); };
      r.appendChild(btn); el.appendChild(r);
    });
  };
  // Daten aus Sicherung/Import übernehmen (für alle)
  async function useData(text, label) {
    let d; try { d = normalize(parse(text)); } catch (e) { toast('Datei kann nicht verwendet werden: ' + e.message, { err: true }); return; }
    const go = await askDialog({ title: 'Daten für alle ersetzen?',
      text: `Der Plan wird für alle durch „${label}“ ersetzt (${d.projects.length} Projekte, ${d.services.length} Einsätze, ${d.absences.length} Urlaube). Der bisherige Stand bleibt in den täglichen Sicherungen erhalten.`,
      buttons: [{ label: 'Abbrechen', value: false, cancel: true }, { label: 'Ersetzen', value: true, cls: 'danger' }] });
    if (!go) return;
    d.schutz = DB.schutz;                                   // Passwortschutz bleibt wie er ist
    if (blocked) {
      // unlesbare Datei aufheben, dann direkt schreiben
      try { const raw = await (await (await dir.getFileHandle(FILE)).getFile()).text(); await writeFs(`plantafel.BESCHAEDIGT-${todayStr()}-${Date.now()}.json`, raw); } catch {}
      try {
        d.version = (d.version || 0) + 1; await writeFs(FILE, JSON.stringify(d, null, 2));
        const f = await readFsFile(); baseText = f.text; base = clone(d); DB = clone(d);
        blocked = false; blockReason = ''; warn('');
      } catch (e) { toast('Schreiben fehlgeschlagen: ' + e.message, { err: true }); return; }
    } else { DB = d; DB.version = (DB.version || 0) + 1; changed(true); }
    $('#dlgSet').close(); render(); updateButtons(); indicator();
    toast(`„${label}“ übernommen`);
  }

  /* ---------- Beispieldaten ---------- */
  function demoData() {
    const P = (nr, name, kunde, ort, pl, start, end, color, progress, status, team, ms, note) =>
      ({ uid: uid(), nr, name, kunde, ort, pl, start, end, color, progress, status, team, ms: ms.map(([d, t]) => ({ d, t })), note });
    const S = (nr, art, kunde, ort, tech, date, days, prio) => ({ uid: uid(), nr, art, kunde, ort, tech, date, days, prio, projekt: '', note: '' });
    const A = (person, art, start, end, note = '') => ({ uid: uid(), person, art, start, end, note });
    return {
      version: 1, techs: ['J. Krämer', 'D. Richter', 'M. Özdemir'],
      employees: ['M. Schulz', 'C. Braun', 'T. Becker', 'L. Hoffmann', 'S. Yilmaz', 'K. Wagner', 'A. Neumann', 'J. Krämer', 'D. Richter', 'M. Özdemir'],
      projects: [
        P('P-2611', 'Neubau Lagerhalle Weber', 'Weber Logistik GmbH', 'Neuss, Hafenstr. 12', 'M. Schulz', '2026-10-26', '2026-12-18', '#3b82f6', 45, 'läuft', ['T. Becker', 'L. Hoffmann', 'S. Yilmaz'], [['2026-11-13', 'Rohbau-Abnahme'], ['2026-12-11', 'Inbetriebnahme Elektro']], 'Kran ab KW 47 verfügbar'),
        P('P-2614', 'Sanierung Schule Nord', 'Stadt Düsseldorf', 'Düsseldorf, Nordstr. 5', 'C. Braun', '2026-11-02', '2026-12-04', '#22c55e', 30, 'läuft', ['K. Wagner', 'A. Neumann'], [['2026-11-20', 'Zwischenabnahme']], 'Arbeiten nur vormittags (Schulbetrieb)'),
        P('P-2618', 'Steuerung Pumpstation', 'Stadtwerke Ratingen', 'Ratingen, Am Wasserwerk 3', 'M. Schulz', '2026-11-09', '2026-11-27', '#f59e0b', 20, 'läuft', ['S. Yilmaz', 'D. Richter'], [['2026-11-25', 'FAT Steuerung']], 'Schaltschrank-Lieferung 16.11.'),
        P('P-2620', 'Retrofit Linie 3', 'Brandt Kunststoffe AG', 'Krefeld, Industriering 40', 'C. Braun', '2026-11-16', '2026-12-23', '#a855f7', 0, 'geplant', ['L. Hoffmann', 'K. Wagner'], [['2026-11-16', 'Kick-off vor Ort'], ['2026-12-21', 'SAT']], 'Stillstand Linie 3 nur KW 49–51'),
        P('P-2622', 'Bürogebäude Hafen', 'Rheinblick Immobilien', 'Düsseldorf, Speditionstr. 9', 'M. Schulz', '2026-10-19', '2026-11-20', '#ec4899', 80, 'kritisch', ['T. Becker', 'A. Neumann'], [['2026-11-20', 'Übergabe']], 'Verzug 3 Tage – Material fehlt'),
        P('P-2625', 'Modernisierung Klinikum', 'Klinikum West', 'Mönchengladbach, Parkweg 1', 'C. Braun', '2026-11-23', '2026-12-11', '#14b8a6', 0, 'geplant', ['S. Yilmaz', 'A. Neumann'], [['2026-12-11', 'Abnahme TÜV']], 'Hygieneunterweisung erforderlich'),
        P('P-2627', 'Kälteanlage Molkerei', 'Molkerei Lindenhof', 'Viersen, Lindenallee 22', 'M. Schulz', '2026-11-30', '2026-12-31', '#ef4444', 0, 'geplant', ['T. Becker', 'K. Wagner'], [], 'Angebot angenommen 04.11.'),
      ],
      services: [
        S('S-1038', 'Wartung', 'Bäckerei Hansen', 'Neuss, Marktplatz 2', 'J. Krämer', '2026-11-03', 1, 'normal'),
        S('S-1040', 'Störungsbehebung', 'Autohaus Mertens', 'Kaarst, Ringstr. 77', 'M. Özdemir', '2026-11-05', 1, 'hoch'),
        S('S-1041', 'Störungsbehebung', 'Stadtwerke Mettmann', 'Mettmann, Talstr. 10', 'J. Krämer', '2026-11-11', 1, 'hoch'),
        S('S-1042', 'Prüfung DGUV V3', 'Druckerei Färber', 'Düsseldorf, Kölner Str. 3', 'D. Richter', '2026-11-12', 2, 'normal'),
        S('S-1043', 'Wartung', 'Hotel Rheinterrasse', 'Düsseldorf, Rheinufer 8', 'M. Özdemir', '2026-11-13', 1, 'normal'),
        S('S-1045', 'Inbetriebnahme', 'Fitness Arena', 'Meerbusch, Sportweg 1', 'J. Krämer', '2026-11-17', 2, 'normal'),
        S('S-1046', 'Notdienst', 'Supermarkt Kolbe', 'Neuss, Hauptstr. 140', 'M. Özdemir', '2026-11-19', 1, 'hoch'),
        S('S-1047', 'Wartung', 'Weber Logistik GmbH', 'Neuss, Hafenstr. 12', 'D. Richter', '2026-11-24', 1, 'normal'),
        S('S-1049', 'Prüfung DGUV V3', 'Kita Sonnenschein', 'Ratingen, Blumenweg 4', 'J. Krämer', '2026-11-26', 1, 'normal'),
        S('S-1050', 'Wartung', 'Klinikum West', 'Mönchengladbach, Parkweg 1', 'M. Özdemir', '2026-12-01', 2, 'normal'),
        S('S-1052', 'Störungsbehebung', 'Brauhaus Schumacher', 'Düsseldorf, Oststr. 123', 'D. Richter', '2026-12-03', 1, 'hoch'),
        S('S-1053', 'Wartung', 'Autohaus Mertens', 'Kaarst, Ringstr. 77', 'J. Krämer', '2026-12-08', 1, 'normal'),
      ],
      absences: [
        A('L. Hoffmann', 'Urlaub', '2026-11-30', '2026-12-02'), A('A. Neumann', 'Schulung', '2026-11-23', '2026-11-24', 'Elektrofachkraft-Unterweisung'),
        A('J. Krämer', 'Urlaub', '2026-11-25', '2026-11-27'), A('M. Özdemir', 'Urlaub', '2026-12-07', '2026-12-09'),
        A('T. Becker', 'Urlaub', '2026-12-21', '2027-01-01', 'Weihnachtsurlaub'), A('C. Braun', 'Überstundenabbau', '2026-11-13', '2026-11-13'),
      ],
    };
  }

  /* ---------- Bedienung ---------- */
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (started) L.save(); }
  }, true);
  document.addEventListener('click', e => { if (e.target.closest('#saveBtn') && started) { L.save(); } });
  window.addEventListener('beforeunload', e => { if (L.dirty() || saving) { e.preventDefault(); e.returnValue = ''; } });

  return L;
})();
