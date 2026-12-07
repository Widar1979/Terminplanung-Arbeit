'use strict';
/* =====================================================================
   Projekt-Plantafel – Oberfläche
   ===================================================================== */
/* Versionsnummer – bei jeder ausgelieferten Änderung erhöhen (Verlauf: README.md) */
const VERSION = '2.0.0', VERSION_DATUM = '07.12.2026';
const LOCAL = !!window.PLANTAFEL_LOKAL;     // true = Variante ohne Server (eine HTML-Datei, lokales Speichern)
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');

/* ---------- Datum (Tage als ganze Zahlen, zeitzonensicher) ---------- */
const DAYMS = 864e5;
const dn = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAYMS); };
const ds = n => new Date(n * DAYMS).toISOString().slice(0, 10);
const dobj = n => new Date(n * DAYMS);
const dow = n => dobj(n).getUTCDay();
const localToday = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAYMS); };
const monday = n => n - ((dow(n) + 6) % 7);
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const fmt = n => { const d = dobj(n); return pad(d.getUTCDate()) + '.' + pad(d.getUTCMonth() + 1) + '.'; };
const fmtY = n => fmt(n) + dobj(n).getUTCFullYear();
function kw(n) {
  const t = dobj(n), w = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - w);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAYMS + 1) / 7);
}
let TODAY = localToday();

/* Gesetzliche Feiertage in Deutschland (bundesweit + regional) */
const LAENDER = { BW: 'Baden-Württemberg', BY: 'Bayern', BE: 'Berlin', BB: 'Brandenburg', HB: 'Bremen', HH: 'Hamburg',
  HE: 'Hessen', MV: 'Mecklenburg-Vorpommern', NI: 'Niedersachsen', NW: 'Nordrhein-Westfalen', RP: 'Rheinland-Pfalz',
  SL: 'Saarland', SN: 'Sachsen', ST: 'Sachsen-Anhalt', SH: 'Schleswig-Holstein', TH: 'Thüringen' };
const HOL = {};
function holidaysOf(y) {
  // Ostersonntag (Gauß'sche Osterformel, gregorianisch)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  const E = dn(`${y}-${pad(mo)}-${pad(da)}`), F = md => dn(`${y}-${md}`), r = {};
  const add = (n, name, reg = null, note = '') => { (r[n] ||= []).push({ name, reg, note }); };
  add(F('01-01'), 'Neujahr');
  add(F('01-06'), 'Heilige Drei Könige', ['BW', 'BY', 'ST']);
  if (y >= 2019) add(F('03-08'), 'Internationaler Frauentag', y >= 2023 ? ['BE', 'MV'] : ['BE']);
  add(E - 2, 'Karfreitag');
  add(E, 'Ostersonntag', ['BB']);
  add(E + 1, 'Ostermontag');
  add(F('05-01'), 'Tag der Arbeit');
  add(E + 39, 'Christi Himmelfahrt');
  add(E + 49, 'Pfingstsonntag', ['BB']);
  add(E + 50, 'Pfingstmontag');
  add(E + 60, 'Fronleichnam', ['BW', 'BY', 'HE', 'NW', 'RP', 'SL'], 'zusätzlich in einzelnen Gemeinden in Sachsen und Thüringen');
  add(F('08-08'), 'Augsburger Hohes Friedensfest', ['BY'], 'nur im Stadtgebiet Augsburg');
  add(F('08-15'), 'Mariä Himmelfahrt', ['SL', 'BY'], 'in Bayern nur in Gemeinden mit überwiegend katholischer Bevölkerung');
  if (y >= 2019) add(F('09-20'), 'Weltkindertag', ['TH']);
  add(F('10-03'), 'Tag der Deutschen Einheit');
  if (y === 2017) add(F('10-31'), 'Reformationstag');
  else add(F('10-31'), 'Reformationstag', y >= 2018 ? ['BB', 'HB', 'HH', 'MV', 'NI', 'SN', 'ST', 'SH', 'TH'] : ['BB', 'MV', 'SN', 'ST', 'TH']);
  add(F('11-01'), 'Allerheiligen', ['BW', 'BY', 'NW', 'RP', 'SL']);
  let bb = F('11-22'); while (dow(bb) !== 3) bb--;            // Mittwoch vor dem 23. November
  add(bb, 'Buß- und Bettag', ['SN']);
  add(F('12-25'), '1. Weihnachtstag');
  add(F('12-26'), '2. Weihnachtstag');
  return r;
}
const hols = n => { const y = dobj(n).getUTCFullYear(); return (HOL[y] ||= holidaysOf(y))[n] || []; };
/* '' = kein Feiertag, 'hol' = bundesweit, 'holr' = nur regional */
const holKind = n => { const l = hols(n); return !l.length ? '' : l.some(x => !x.reg) ? 'hol' : 'holr'; };
function holidaysBetween(a, b) { const out = []; for (let n = a; n <= b; n++) hols(n).forEach(h => out.push({ n, ...h })); return out; }
const holShort = h => h.reg ? h.reg.join(', ') : 'bundesweit';
function holTipRows(n) {
  return hols(n).map(h => `<div class="hhd"><span class="hdot ${h.reg ? 'r' : ''}"></span>${esc(h.name)}</div>` +
    (h.reg ? `<div class="hreg">Gilt in: ${h.reg.map(c => LAENDER[c]).join(', ')}${h.note ? `<br><i>${esc(h.note)}</i>` : ''}</div>`
           : '<div class="hreg">Gesetzlicher Feiertag in ganz Deutschland</div>')).join('');
}

/* ---------- Einstellungen (pro Bildschirm) ---------- */
const PREF_KEY = 'plantafel-prefs';
const prefs = Object.assign({ zoom: 'tag', wall: false, lockStart: false, idle: 5, collapsed: {},
  filter: { 'läuft': true, 'geplant': true, 'kritisch': true, 'abgeschlossen': false } },
  JSON.parse(localStorage.getItem(PREF_KEY) || '{}'));
const savePrefs = () => localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
let locked = !!prefs.lockStart;
// gesperrt = Sperre dieses Bildschirms ODER Passwortschutz aktiv und nicht angemeldet (zentrale Variante)
const isLocked = () => LOCAL ? !LOKAL.editing() : locked;

const STATUS = { 'läuft': '#22c55e', 'geplant': '#94a3b8', 'kritisch': '#ef4444', 'abgeschlossen': '#64748b' };
const PALETTE = ['#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#ef4444', '#eab308', '#06b6d4', '#84cc16', '#f97316', '#8b5cf6', '#64748b'];
const ZW = { tag: 32, woche: 12, monat: 4.5 };
function metrics() {
  const s = prefs.wall ? 1.3 : 1, R = Math.round;
  return { s, dw: ZW[prefs.zoom] * s, lab: R(340 * s), hMon: R(28 * s), hKw: R(26 * s), hDay: R(36 * s),
    hP: R(64 * s), hBar: R(40 * s), lane: R(44 * s), sBar: R(36 * s) };
}

/* ---------- Daten ---------- */
let DB = { projects: [], services: [], techs: [], employees: [], absences: [], version: 0 };
let G = null;                       // aktuelle Geometrie
const P = uid => DB.projects.find(p => p.uid === uid);
const SV = uid => DB.services.find(s => s.uid === uid);
const AB = uid => (DB.absences || []).find(x => x.uid === uid);
const board = $('#board'), canvas = $('#canvas');

function query() { return $('#search').value.toLowerCase().trim(); }
function visibleProjects() {
  const q = query();
  return DB.projects.filter(p => prefs.filter[p.status] !== false &&
    (!q || [p.nr, p.name, p.kunde, p.ort, p.pl, (p.team || []).join(' '), p.note].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => a.start.localeCompare(b.start) || a.nr.localeCompare(b.nr));
}
function visibleServices() {
  const q = query();
  return DB.services.filter(s => !q || [s.nr, s.art, s.kunde, s.ort, s.tech, s.note, P(s.projekt)?.name].join(' ').toLowerCase().includes(q));
}
function techRows() {
  const list = [...DB.techs];
  DB.services.forEach(s => { if (!list.includes(s.tech)) list.push(s.tech); });
  return list;
}
function personRows() {
  const list = [...(DB.employees || [])];
  (DB.absences || []).forEach(x => { if (!list.includes(x.person)) list.push(x.person); });
  return list;
}
function visibleAbsences() {
  const q = query();
  return (DB.absences || []).filter(x => !q || [x.person, x.art, x.note].join(' ').toLowerCase().includes(q));
}
const ABS_COL = { 'Urlaub': '#38bdf8', 'Überstundenabbau': '#2dd4bf', 'Schulung': '#a3e635', 'Sonstige Abwesenheit': '#94a3b8' };
/* Abwesenheiten einer Person, die den Zeitraum a..b berühren */
function absOf(person, a, b, skipUid) {
  return (DB.absences || []).filter(x => x.person === person && x.uid !== skipUid && dn(x.start) <= b && dn(x.end) >= a);
}
/* Arbeitstage = Mo–Fr ohne bundesweite Feiertage */
function workdays(a, b) { let n = 0; for (let x = a; x <= b; x++) { const w = dow(x); if (w > 0 && w < 6 && holKind(x) !== 'hol') n++; } return n; }
const rng = (k, o) => k === 's' ? [dn(o.date), dn(o.date) + o.days - 1] : [dn(o.start), dn(o.end)];
const initials = t => t.split(/\s+/).map(x => x[0] || '').join('').replace(/\./g, '').slice(0, 3).toUpperCase();
const cz = k => prefs.collapsed[k] ? '▸' : '▾';
function range() {
  let lo = TODAY - 42, hi = TODAY + 200;
  DB.projects.forEach(p => { lo = Math.min(lo, dn(p.start)); hi = Math.max(hi, dn(p.end)); });
  DB.services.forEach(s => { lo = Math.min(lo, dn(s.date)); hi = Math.max(hi, dn(s.date) + s.days); });
  (DB.absences || []).forEach(x => { lo = Math.min(lo, dn(x.start)); hi = Math.max(hi, dn(x.end)); });
  lo = monday(Math.max(lo, TODAY - 730)) - 7; hi = Math.min(hi, TODAY + 1100) + 21;
  if (prefs.zoom === 'monat') { const d = dobj(lo); lo = dn(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`); }
  return { lo, N: hi - lo };
}
function lanesFor(list, k = 's') {
  const ends = [], map = new Map();
  [...list].sort((x, y) => rng(k, x)[0] - rng(k, y)[0]).forEach(s => {
    const [a, e] = rng(k, s);
    let l = ends.findIndex(x => x < a);
    if (l < 0) { l = ends.length; ends.push(e); } else ends[l] = e;
    map.set(s.uid, l);
  });
  return { map, count: Math.max(1, ends.length) };
}

/* =====================================================================
   Darstellung
   ===================================================================== */
let pendingRender = false;
function render(opt = {}) {
  if (drag) { pendingRender = true; return; }
  const prev = G;
  const anchorDay = opt.anchorDay ?? (prev ? prev.lo + board.scrollLeft / prev.dw : null);
  const top = board.scrollTop;
  const m = metrics(), r = range(), lo = r.lo;
  const N = Math.max(r.N, Math.ceil(3 * (board.clientWidth || 1600) / m.dw));   // Zeitachse immer breiter als der Bildschirm
  G = { ...m, lo, N };
  const W = N * m.dw, dw = m.dw, zoom = prefs.zoom;
  document.documentElement.style.setProperty('--lab', m.lab + 'px');
  document.body.classList.toggle('wall', prefs.wall);
  document.body.classList.toggle('lock', isLocked());

  /* --- Kopf mit Zeitskala --- */
  const third = zoom !== 'monat';
  const headH = m.hMon + m.hKw + (third ? m.hDay : 0);
  let h = `<div class="thead" style="height:${headH}px"><div class="corner">Projekt / Mitarbeiter</div><div class="scale" style="width:${W}px;height:${headH}px">`;
  for (let i = 0; i < N;) {
    const d = dobj(lo + i), mo = d.getUTCMonth(); let j = i;
    while (j < N && dobj(lo + j).getUTCMonth() === mo) j++;
    const w = (j - i) * dw;
    h += `<div class="sc mon" style="left:${i * dw}px;width:${w}px;top:0;height:${m.hMon}px"><span class="stk">${w > 120 ? MON[mo] + ' ' + d.getUTCFullYear() : w > 45 ? MON[mo].slice(0, 3) : ''}</span></div>`;
    i = j;
  }
  for (let i = 0; i < N;) {
    const n = lo + i; let j = i + 1;
    while (j < N && dow(lo + j) !== 1) j++;
    const w = (j - i) * dw, cur = TODAY >= n && TODAY < lo + j;
    const wh = holidaysBetween(n, lo + j - 1), whk = !wh.length ? '' : wh.some(x => !x.reg) ? 'hol' : 'holr';
    const hw = wh.length && zoom !== 'tag' ? ` data-hw="${n}"` : '';
    const dots = wh.length ? `<span class="hdots">${[...new Set(wh.map(x => x.reg ? 'r' : ''))].map(c => `<span class="hdot ${c}"></span>`).join('')}</span>` : '';
    h += `<div class="sc kw ${cur ? 'cur' : ''} ${zoom === 'monat' && whk ? 'kw-' + whk : ''}" style="left:${i * dw}px;width:${w}px;top:${m.hMon}px;height:${m.hKw}px"${hw}><span class="stk">${w > 60 ? 'KW ' + kw(n) : w > 20 ? kw(n) : ''}</span></div>`;
    if (zoom === 'woche') h += `<div class="sc day ${cur ? 'today' : ''}" style="left:${i * dw}px;width:${w}px;top:${m.hMon + m.hKw}px;height:${m.hDay}px;padding-top:${Math.round(8 * m.s)}px"${hw}><b>${w > 60 ? fmt(n) : ''}${dots}</b></div>`;
    i = j;
  }
  if (zoom === 'tag') for (let i = 0; i < N; i++) {
    const n = lo + i, wd = dow(n), hk = holKind(n);
    const cls = [wd === 0 || wd === 6 ? 'we' : '', hk, wd === 1 ? 'mo' : '', n === TODAY ? 'today' : ''].join(' ');
    h += `<div class="sc day ${cls}" style="left:${i * dw}px;width:${dw}px;top:${m.hMon + m.hKw}px;height:${m.hDay}px"${hk ? ` data-h="${n}"` : ''}>${WD[wd]}<b>${dobj(n).getUTCDate()}</b></div>`;
  }
  h += `</div></div>`;

  /* --- Hintergrundraster --- */
  h += `<div class="rows" style="width:${m.lab + W}px"><div class="bgcols" style="left:${m.lab}px;width:${W}px">`;
  for (let i = 0; i < N; i++) {
    const n = lo + i, wd = dow(n), first = dobj(n).getUTCDate() === 1;
    const hk = holKind(n);
    if (zoom !== 'monat' && (wd === 0 || wd === 6 || hk)) h += `<div class="bgc ${hk || 'we'}" style="left:${i * dw}px;width:${dw}px"></div>`;
    if (zoom === 'tag') h += `<div class="bgl ${wd === 1 ? 's' : ''}" style="left:${i * dw}px"></div>`;
    else if (zoom === 'woche' && wd === 1) h += `<div class="bgl ${first ? 's' : ''}" style="left:${i * dw}px"></div>`;
    else if (zoom === 'monat' && (first || wd === 1)) h += `<div class="bgl ${first ? 's' : ''}" style="left:${i * dw}px"></div>`;
  }
  h += `</div>`;

  /* --- Projekte --- */
  const vp = visibleProjects();
  const hiddenP = DB.projects.length - vp.length;
  h += `<div class="sec" data-sec="p"><span>${cz('p')} Projekte (${vp.length}${hiddenP ? ` · ${hiddenP} ausgeblendet` : ''})</span></div>`;
  if (!prefs.collapsed.p) {
  if (!vp.length) h += `<div class="row" style="height:${m.hP}px"><div class="empty">Keine Projekte sichtbar – mit „＋ Projekt“ anlegen oder Filter/Suche prüfen.</div></div>`;
  vp.forEach(p => {
    const sc = STATUS[p.status], over = p.status !== 'abgeschlossen' && dn(p.end) < TODAY;
    h += `<div class="row" style="height:${m.hP}px">
      <div class="lab" data-p="${p.uid}"><div class="sw" style="background:${p.color}"></div>
        <div class="meta"><span class="id" style="background:${p.color}">${esc(p.nr)}</span> ${over ? '<span class="warn">⚠ überfällig</span>' : ''}
          <div class="nm">${esc(p.name)}</div><div class="sub">${esc(p.kunde)}${p.pl ? ' · PL ' + esc(p.pl) : ''}</div></div>
        <span class="st" style="color:${sc};border-color:${sc}">${p.status}</span></div>
      <div class="track" style="width:${W}px">${barP(p)}</div></div>`;
  });
  }

  /* --- Außeneinsätze --- */
  const vs = visibleServices();
  h += `<div class="sec sec-svc" data-sec="s"><span>${cz('s')} 🔧 Außeneinsätze / Service-Termine</span></div>`;
  const techs = prefs.collapsed.s ? [] : techRows();
  if (!techs.length && !prefs.collapsed.s) h += `<div class="row" style="height:${m.lane + 8}px"><div class="empty">Noch keine Techniker – unter ⚙ Einstellungen anlegen.</div></div>`;
  techs.forEach(t => {
    const list = vs.filter(s => s.tech === t), L = lanesFor(list);
    const upcoming = DB.services.filter(s => s.tech === t && dn(s.date) + s.days - 1 >= TODAY).length;
    const ini = initials(t);
    h += `<div class="row" style="height:${L.count * m.lane + 8}px">
      <div class="lab tech" style="cursor:default"><div class="av">${esc(ini)}</div>
        <div class="meta"><div class="nm">${esc(t)}</div><div class="sub">${DB.techs.includes(t) ? 'Servicetechniker' : 'nicht in Technikerliste'} · ${upcoming} offene Einsätze</div></div></div>
      <div class="track" data-tech="${esc(t)}" style="width:${W}px">${list.map(s => barS(s, L.map.get(s.uid))).join('')}</div></div>`;
  });

  /* --- Urlaub / Abwesenheiten --- */
  const va = visibleAbsences();
  const absToday = new Set((DB.absences || []).filter(x => dn(x.start) <= TODAY && dn(x.end) >= TODAY).map(x => x.person));
  h += `<div class="sec sec-abs" data-sec="a"><span>${cz('a')} 🏖 Urlaub / Abwesenheiten${absToday.size ? ` · heute abwesend: ${absToday.size}` : ''}</span></div>`;
  if (!prefs.collapsed.a) {
    const people = personRows();
    if (!people.length) h += `<div class="row" style="height:${m.lane + 8}px"><div class="empty">Noch keine Mitarbeiter – unter ⚙ Einstellungen anlegen oder mit „＋ Urlaub“ eintragen.</div></div>`;
    const y = dobj(TODAY).getUTCFullYear(), y0 = dn(`${y}-01-01`), y1 = dn(`${y}-12-31`);
    people.forEach(pn => {
      const list = va.filter(x => x.person === pn), L = lanesFor(list, 'a');
      const ut = (DB.absences || []).filter(x => x.person === pn && x.art === 'Urlaub')
        .reduce((sum, x) => sum + workdays(Math.max(dn(x.start), y0), Math.min(dn(x.end), y1)), 0);
      h += `<div class="row" style="height:${L.count * m.lane + 8}px">
        <div class="lab" style="cursor:default"><div class="av ab">${esc(initials(pn))}</div>
          <div class="meta"><div class="nm">${esc(pn)}</div><div class="sub">${ut} Urlaubstage ${y} eingetragen</div></div>${absToday.has(pn) ? '<span class="now">heute abwesend</span>' : ''}</div>
        <div class="track" data-person="${esc(pn)}" style="width:${W}px">${list.map(x => barA(x, L.map.get(x.uid))).join('')}</div></div>`;
    });
  }

  if (TODAY >= lo && TODAY < lo + N) h += `<div class="nowline" style="left:${m.lab + (TODAY - lo) * dw + dw / 2 - 1.5}px"></div>`;
  h += `</div>`;

  canvas.style.width = (m.lab + W) + 'px';
  canvas.innerHTML = h;
  if (anchorDay == null) scrollToday(false);
  else board.scrollLeft = (anchorDay - lo) * dw;
  board.scrollTop = top;
  if (opt.after) opt.after();
  renderKpis(); renderFilter(); fillDatalists();
}

function barP(p) {
  const { lo, dw, hP, hBar } = G;
  const a = dn(p.start), e = dn(p.end);
  let s = `<div class="bar ${p.status === 'abgeschlossen' ? 'done' : ''}" data-p="${p.uid}" style="left:${(a - lo) * dw}px;width:${Math.max(8, (e - a + 1) * dw)}px;top:${(hP - hBar) / 2}px;height:${hBar}px;background:${p.color}40;border-color:${p.color}">
    <div class="pf" style="width:${p.progress}%;background:${p.color}"></div>
    <div class="txt"><span class="tag">${esc(p.nr)}</span>${esc(p.name)}<span class="pct">${p.progress}%</span></div>
    <div class="hdl l"></div><div class="hdl r"></div></div>`;
  (p.ms || []).forEach(m => {
    s += `<div class="ms" data-p="${p.uid}" style="left:${(dn(m.d) - lo) * dw + dw / 2 - 7.5}px;top:${hP - 15}px"></div>`;
  });
  return s;
}
// Werkzeug-Symbol als Grafik (Emoji sitzt je nach Schriftart schief)
const WRENCH = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>';
function barS(sv, lane) {
  const { lo, dw, lane: LH, sBar } = G;
  const a = dn(sv.date), w = Math.max(8, sv.days * dw - 2), pr = P(sv.projekt);
  const txt = w >= 70 ? WRENCH + `<span class="kn">${esc(sv.kunde)}</span>` : w >= 18 ? WRENCH : '';
  const sh = holidaysBetween(a, a + sv.days - 1);
  const hm = sh.length ? `<span class="hmark ${sh.some(x => !x.reg) ? '' : 'r'}"></span>` : '';
  const konf = absOf(sv.tech, a, a + sv.days - 1).length ? 'konf' : '';
  return `<div class="svc ${sv.prio === 'hoch' ? 'hoch' : ''} ${konf}" data-s="${sv.uid}" style="left:${(a - lo) * dw + 1}px;width:${w}px;top:${4 + lane * LH + (LH - sBar) / 2}px;height:${sBar}px">
    ${pr ? `<div class="pstripe" style="background:${pr.color}"></div>` : ''}<div class="txt">${txt}</div>${hm}
    <div class="hdl l"></div><div class="hdl r"></div></div>`;
}

const SUN = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
function barA(x, lane) {
  const { lo, dw, lane: LH, sBar } = G;
  const [a, e] = rng('a', x), w = Math.max(8, (e - a + 1) * dw - 2), c = ABS_COL[x.art] || '#94a3b8';
  const ico = x.art === 'Urlaub' ? SUN : `<span class="ini">${esc(x.art[0])}</span>`;
  const txt = w >= 170 ? ico + `<span class="kn">${esc(x.art)} · ${workdays(a, e)} Arbeitstage</span>` : w >= 80 ? ico + `<span class="kn">${esc(x.art)}</span>` : w >= 18 ? ico : '';
  return `<div class="abs" data-a="${x.uid}" style="left:${(a - lo) * dw + 1}px;width:${w}px;top:${4 + lane * LH + (LH - sBar) / 2}px;height:${sBar}px;border-color:${c};background:${c}2e;color:${c}">
    <div class="txt">${txt}</div><div class="hdl l"></div><div class="hdl r"></div></div>`;
}

function renderKpis() {
  const c = s => DB.projects.filter(p => p.status === s).length;
  const over = DB.projects.filter(p => p.status !== 'abgeschlossen' && dn(p.end) < TODAY).length;
  const wk = monday(TODAY);
  const sw = DB.services.filter(s => { const a = dn(s.date); return a + s.days - 1 >= wk && a <= wk + 6; }).length;
  $('#kpis').innerHTML =
    `<div class="kpi"><b>${c('läuft')}</b><span>laufend</span></div>` +
    `<div class="kpi"><b style="color:${c('kritisch') ? '#ef4444' : ''}">${c('kritisch')}</b><span>kritisch</span></div>` +
    (over ? `<div class="kpi"><b style="color:#f87171">${over}</b><span>überfällig</span></div>` : '') +
    `<div class="kpi"><b>${c('geplant')}</b><span>geplant</span></div>` +
    `<div class="kpi"><b style="color:var(--svc)">${sw}</b><span>Einsätze KW${kw(TODAY)}</span></div>` +
    `<div class="kpi"><b style="color:#38bdf8">${new Set((DB.absences || []).filter(x => dn(x.start) <= TODAY && dn(x.end) >= TODAY).map(x => x.person)).size}</b><span>abwesend</span></div>`;
}
function renderFilter() {
  const box = $('#filterbox');
  if (box.contains(document.activeElement)) return;
  box.innerHTML = '<div class="mut" style="margin-bottom:4px">Projekte mit Status anzeigen:</div>' +
    Object.keys(STATUS).map(s => `<label><input type="checkbox" data-st="${s}" ${prefs.filter[s] !== false ? 'checked' : ''}><span class="dot" style="background:${STATUS[s]}"></span>${s} (${DB.projects.filter(p => p.status === s).length})</label>`).join('');
  // Abweichung vom Standard (alles außer „abgeschlossen“ sichtbar) anzeigen
  const n = Object.keys(STATUS).filter(s => (prefs.filter[s] !== false) !== (s !== 'abgeschlossen')).length;
  $('#filter summary').textContent = n ? `Filter (${n}) ▾` : 'Filter ▾';
  $('#filter summary').classList.toggle('on', n > 0);
}
function fillDatalists() {
  $('#dlTech').innerHTML = techRows().map(t => `<option value="${esc(t)}">`).join('');
  const ppl = new Set(); DB.projects.forEach(p => { if (p.pl) ppl.add(p.pl); (p.team || []).forEach(t => ppl.add(t)); });
  $('#dlPeople').innerHTML = [...ppl].sort().map(t => `<option value="${esc(t)}">`).join('');
  const emp = new Set([...personRows(), ...techRows(), ...ppl]);
  $('#dlEmp').innerHTML = [...emp].map(t => `<option value="${esc(t)}">`).join('');
}

/* ---------- Navigation ---------- */
function timelineWidth() { return board.clientWidth - G.lab; }
function scrollToday(smooth) {
  if (!G) return;
  const x = (TODAY - G.lo) * G.dw - timelineWidth() * 0.18;
  board.scrollTo({ left: Math.max(0, x), behavior: smooth ? 'smooth' : 'auto' });
}
function nav(dir, big) {
  const step = { tag: 7, woche: 28, monat: 91 }[prefs.zoom] * (big ? 4 : 1);
  board.scrollBy({ left: dir * step * G.dw, behavior: 'smooth' });
}
function setZoom(z, atX) {
  if (!ZW[z] || z === prefs.zoom) return;
  // Ist „heute“ sichtbar, bleibt es an seiner Stelle – sonst der Punkt unter der Maus bzw. die Bildmitte
  const todayX = (TODAY - G.lo) * G.dw - board.scrollLeft;
  const keepToday = atX == null && todayX >= 0 && todayX <= timelineWidth();
  const px = keepToday ? todayX : (atX ?? timelineWidth() / 2);
  const day = keepToday ? TODAY : G.lo + (board.scrollLeft + px) / G.dw;
  prefs.zoom = z; savePrefs(); updateButtons();
  render({ anchorDay: 0, after: () => { board.scrollLeft = (day - G.lo) * G.dw - px; } });
}
function updateButtons() {
  $$('#zoom .btn').forEach(b => b.classList.toggle('on', b.dataset.zoom === prefs.zoom));
  if (LOCAL) {
    const ed = LOKAL.editing();
    $('#lock').textContent = ed ? '✅' : '✏️';
    $('#lock').title = ed ? 'Bearbeitung beenden – dann kann jemand anderes bearbeiten (L)' : 'Bearbeiten beginnen (L)' + (LOKAL.protectionActive() ? ' – mit Passwort' : '');
    $('#lock').classList.toggle('on', ed); $('#lock').classList.remove('locked');
    ['#newP', '#newS', '#newA'].forEach(id => { $(id).hidden = !ed; });          // Zuschauer legen nichts an
  } else {
    $('#lock').textContent = locked ? '🔒' : '🔓';
    $('#lock').title = 'Bearbeitung sperren/entsperren (L)';
    $('#lock').classList.toggle('locked', locked);
  }
  document.body.classList.toggle('lock', isLocked());
  $('#wall').classList.toggle('on', prefs.wall);
  $('#hint').textContent = LOCAL ? LOKAL.statusText() + (LOKAL.editing() ? ' · Ziehen = verschieben · Klick = bearbeiten · ✅ = fertig' : ' · zum Bearbeiten ✏️ anklicken')
    : locked
    ? '🔒 Gesperrt: nur Ansicht · entsperren mit 🔒 oder Taste L'
    : 'Ziehen = verschieben · Rand = Dauer · Klick = bearbeiten · Strg+Z = zurück';
}

/* =====================================================================
   Tooltip
   ===================================================================== */
const tip = $('#tip'); let tipFor = null;
function tipHTML(el) {
  if (el.dataset.h) {
    const n = Number(el.dataset.h);
    return `<div class="hd" style="border-color:#c084fc">🎉 Feiertag · ${WD[dow(n)]} ${fmtY(n)}</div>${holTipRows(n)}`;
  }
  if (el.dataset.hw) {
    const n = Number(el.dataset.hw), e = Math.min(n + 6, G.lo + G.N - 1);
    const days = []; for (let x = n; x <= e; x++) if (hols(x).length) days.push(x);
    return `<div class="hd" style="border-color:#c084fc">🎉 Feiertage in KW ${kw(n)}</div>` +
      days.map(x => `<div class="hday">${WD[dow(x)]} ${fmt(x)}</div>${holTipRows(x)}`).join('');
  }
  if (el.dataset.a) {
    const x = AB(el.dataset.a); if (!x) return '';
    const [a, e] = rng('a', x), c = ABS_COL[x.art] || '#94a3b8';
    const svc = DB.services.filter(s => s.tech === x.person && dn(s.date) <= e && dn(s.date) + s.days - 1 >= a);
    const prj = DB.projects.filter(p => p.status !== 'abgeschlossen' && [p.pl, ...(p.team || [])].includes(x.person) && dn(p.start) <= e && dn(p.end) >= a);
    return `<div class="hd" style="border-color:${c}"><span class="id" style="background:${c}">${esc(x.art)}</span>${esc(x.person)}</div>
    <table>
      <tr><td>Zeitraum</td><td>${WD[dow(a)]} ${fmtY(a)} – ${WD[dow(e)]} ${fmtY(e)}</td></tr>
      <tr><td>Dauer</td><td><b>${workdays(a, e)} Arbeitstage</b> · ${e - a + 1} Kalendertage</td></tr>
      ${x.note ? `<tr><td>Bemerkung</td><td>${esc(x.note)}</td></tr>` : ''}
      ${svc.length ? `<tr><td style="color:#fdba74">⚠ Einsätze</td><td>${svc.map(s => `${fmt(dn(s.date))} ${esc(s.kunde)}`).join('<br>')}</td></tr>` : ''}
      ${prj.length ? `<tr><td>Projekte</td><td>${prj.map(p => `<span class="dot" style="background:${p.color}"></span>${esc(p.nr)} ${esc(p.name)}`).join('<br>')}</td></tr>` : ''}
    </table><div class="foot">Arbeitstage = Mo–Fr ohne bundesweite Feiertage</div>`;
  }
  if (el.dataset.p) {
    const p = P(el.dataset.p); if (!p) return '';
    const a = dn(p.start), e = dn(p.end), over = p.status !== 'abgeschlossen' && e < TODAY;
    const svc = DB.services.filter(s => s.projekt === p.uid);
    const teamAbs = [...new Set([p.pl, ...(p.team || [])].filter(Boolean))].flatMap(n => absOf(n, a, e));
    return `<div class="hd" style="border-color:${p.color}"><span class="id" style="background:${p.color}">${esc(p.nr)}</span>${esc(p.name)}</div>
    <table>
      <tr><td>Kunde</td><td>${esc(p.kunde) || '–'}</td></tr>
      <tr><td>Ort</td><td>${esc(p.ort) || '–'}</td></tr>
      <tr><td>Projektleitung</td><td>${esc(p.pl) || '–'}</td></tr>
      <tr><td>Laufzeit</td><td>${fmtY(a)} – ${fmtY(e)} (${e - a + 1} Tage · KW ${kw(a)}–${kw(e)})</td></tr>
      <tr><td>Status</td><td><span class="dot" style="background:${STATUS[p.status]}"></span>${p.status}${over ? ' <b style="color:#f87171">· überfällig</b>' : ''}</td></tr>
      ${p.team?.length ? `<tr><td>Team</td><td>${esc(p.team.join(', '))}</td></tr>` : ''}
      ${p.ms?.length ? `<tr><td>Meilensteine</td><td>${[...p.ms].sort((x, y) => x.d.localeCompare(y.d)).map(m => '◆ ' + fmt(dn(m.d)) + ' ' + esc(m.t)).join('<br>')}</td></tr>` : ''}
      ${svc.length ? `<tr><td>Außeneinsätze</td><td>${svc.map(s => '🔧 ' + fmt(dn(s.date)) + ' ' + esc(s.tech)).join('<br>')}</td></tr>` : ''}
      ${teamAbs.length ? `<tr><td style="color:#7dd3fc">Abwesend</td><td>${teamAbs.map(x => `${esc(x.person)}: ${esc(x.art)} ${fmt(dn(x.start))}–${fmt(dn(x.end))}`).join('<br>')}</td></tr>` : ''}
      ${p.note ? `<tr><td>Hinweis</td><td>${esc(p.note)}</td></tr>` : ''}
    </table>
    <div class="prog"><div style="width:${p.progress}%;background:${p.color}"></div></div><div class="foot">Fortschritt ${p.progress} %</div>`;
  }
  const s = SV(el.dataset.s); if (!s) return '';
  const a = dn(s.date), e = a + s.days - 1, pr = P(s.projekt);
  return `<div class="hd" style="border-color:var(--svc)"><span class="id" style="background:var(--svc)">🔧 ${esc(s.nr)}</span>Außeneinsatz · ${esc(s.art)}</div>
  <table>
    <tr><td>Kunde</td><td>${esc(s.kunde)}</td></tr>
    <tr><td>Adresse</td><td>${esc(s.ort) || '–'}</td></tr>
    <tr><td>Techniker</td><td>${esc(s.tech)}</td></tr>
    <tr><td>Termin</td><td>${WD[dow(a)]} ${fmtY(a)}${s.days > 1 ? ' – ' + WD[dow(e)] + ' ' + fmtY(e) : ''} · KW ${kw(a)}</td></tr>
    <tr><td>Dauer</td><td>${s.days} ${s.days > 1 ? 'Tage' : 'Tag'}</td></tr>
    <tr><td>Priorität</td><td>${s.prio === 'hoch' ? '<b style="color:#f87171">HOCH</b>' : 'normal'}</td></tr>
    ${pr ? `<tr><td>Projekt</td><td><span class="dot" style="background:${pr.color}"></span>${esc(pr.nr)} ${esc(pr.name)}</td></tr>` : ''}
    ${holRowsFor(a, e)}
    ${absOf(s.tech, a, e).map(x => `<tr><td style="color:#7dd3fc">⚠ Abwesend</td><td>${esc(s.tech)}: ${esc(x.art)} ${fmt(dn(x.start))}–${fmt(dn(x.end))}</td></tr>`).join('')}
    ${s.note ? `<tr><td>Bemerkung</td><td>${esc(s.note)}</td></tr>` : ''}
  </table>`;
}
function holRowsFor(a, e) {
  const l = holidaysBetween(a, e); if (!l.length) return '';
  return `<tr><td style="color:#f0abfc">⚠ Feiertag</td><td>${l.map(h => `${fmt(h.n)} ${esc(h.name)} <span class="mut">(${holShort(h)})</span>`).join('<br>')}</td></tr>`;
}
function showTip(el, x, y, pinned) {
  const html = tipHTML(el); if (!html) return;
  const editable = el.dataset.p || el.dataset.s || el.dataset.a;
  tip.innerHTML = html + (pinned && !isLocked() && editable ? '<div class="act">Nochmal antippen zum Bearbeiten</div>' : '');
  tip.classList.add('on'); tip.classList.toggle('pinned', !!pinned);
  tipFor = tipKey(el);
  placeTip(x, y);
}
function tipKey(el) { return el.dataset.p || el.dataset.s || el.dataset.a || 'h' + (el.dataset.h || el.dataset.hw); }
function placeTip(x, y) {
  const r = tip.getBoundingClientRect(); let L = x + 18, T = y + 18;
  if (L + r.width > innerWidth - 8) L = x - r.width - 18;
  if (T + r.height > innerHeight - 8) T = y - r.height - 18;
  tip.style.left = Math.max(8, L) + 'px'; tip.style.top = Math.max(8, T) + 'px';
}
function hideTip() { tip.classList.remove('on', 'pinned'); tipFor = null; }

document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || drag) return;
  const el = e.target.closest?.('#board [data-p], #board [data-s], #board [data-a], #board [data-h], #board [data-hw]');
  if (el) { if (tipFor !== tipKey(el) || tip.classList.contains('pinned')) showTip(el, e.clientX, e.clientY, false); else placeTip(e.clientX, e.clientY); }
  else if (!tip.classList.contains('pinned')) hideTip();
});
board.addEventListener('scroll', () => { if (!tip.classList.contains('pinned')) hideTip(); }, { passive: true });

/* =====================================================================
   Ziehen, Verschieben, Laufzeit ändern
   ===================================================================== */
let drag = null, suppressClick = false, lastPtr = 'mouse';
const dragInfo = $('#dragInfo');
document.addEventListener('pointerdown', e => { lastPtr = e.pointerType; activity(); }, true);

board.addEventListener('pointerdown', e => {
  if (e.button !== 0 || isLocked()) return;
  const el = e.target.closest('.bar, .svc, .abs'); if (!el) return;
  const k = el.classList.contains('svc') ? 's' : el.classList.contains('abs') ? 'a' : 'p';
  const item = k === 's' ? SV(el.dataset.s) : k === 'a' ? AB(el.dataset.a) : P(el.dataset.p);
  if (!item) return;
  const mode = e.target.classList.contains('hdl') ? (e.target.classList.contains('l') ? 'l' : 'r') : 'move';
  const [a, b] = rng(k, item);
  const orig = k === 's' ? item.tech : k === 'a' ? item.person : null;
  drag = { el, k, isS: k !== 'p', item, mode, a, b, na: a, nb: b, x0: e.clientX, y0: e.clientY, sl0: board.scrollLeft,
    lastX: e.clientX, lastY: e.clientY, moved: false, orig, row: orig, id: e.pointerId, raf: 0 };
  try { el.setPointerCapture(e.pointerId); } catch {}
});
board.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.lastX = e.clientX; drag.lastY = e.clientY;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    drag.moved = true; drag.el.classList.add('dragging'); hideTip();
    drag.raf = requestAnimationFrame(autoScroll);
  }
  updateDrag();
});
function updateDrag() {
  const d = drag, dd = Math.round((d.lastX - d.x0 + board.scrollLeft - d.sl0) / G.dw);
  let a = d.a, b = d.b;
  if (d.mode === 'move') { a += dd; b += dd; }
  else if (d.mode === 'l') a = Math.min(a + dd, b);
  else b = Math.max(b + dd, a);
  d.na = a; d.nb = b;
  const off = d.isS ? 1 : 0;
  d.el.style.left = ((a - G.lo) * G.dw + off) + 'px';
  d.el.style.width = Math.max(8, (b - a + 1) * G.dw - 2 * off) + 'px';
  let extra = '';
  if (d.k !== 'p' && d.mode === 'move') {
    d.el.style.transform = `translateY(${d.lastY - d.y0}px)`;
    d.el.style.visibility = 'hidden';
    const under = document.elementFromPoint(d.lastX, d.lastY)?.closest(d.k === 's' ? '.track[data-tech]' : '.track[data-person]');
    d.el.style.visibility = '';
    $$('.track.drop').forEach(t => t.classList.remove('drop'));
    if (under) { d.row = d.k === 's' ? under.dataset.tech : under.dataset.person; if (d.row !== d.orig) { under.classList.add('drop'); extra = ' → ' + d.row; } }
  }
  if (d.k === 's') {
    const dh = holidaysBetween(a, b);
    if (dh.length) extra += ' · ⚠ ' + dh.map(x => `${fmt(x.n)} ${x.name} (${holShort(x)})`).join(' · ');
    const ab = absOf(d.row || d.orig, a, b);
    if (ab.length) extra += ` · ⚠ ${d.row || d.orig} abwesend (${ab.map(x => x.art).join(', ')})`;
  }
  if (d.k === 'a') extra += ` · ${workdays(a, b)} Arbeitstage`;
  dragInfo.textContent = `${WD[dow(a)]} ${fmt(a)} – ${WD[dow(b)]} ${fmt(b)} · ${b - a + 1} ${b > a ? 'Tage' : 'Tag'}${extra}`;
  dragInfo.style.display = 'block';
  dragInfo.style.left = (d.lastX + 16) + 'px'; dragInfo.style.top = (d.lastY - 44) + 'px';
}
function autoScroll() {
  if (!drag || !drag.moved) return;
  const r = board.getBoundingClientRect(); let v = 0;
  if (drag.lastX > r.right - 60) v = Math.min(25, (drag.lastX - (r.right - 60)) / 2);
  else if (drag.lastX < r.left + G.lab + 40) v = -Math.min(25, (r.left + G.lab + 40 - drag.lastX) / 2);
  if (v) { board.scrollLeft += v; updateDrag(); }
  drag.raf = requestAnimationFrame(autoScroll);
}
async function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; drag = null;
  cancelAnimationFrame(d.raf); dragInfo.style.display = 'none';
  $$('.track.drop').forEach(t => t.classList.remove('drop'));
  if (!d.moved) { if (pendingRender) { pendingRender = false; render(); } return; }
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 300);
  pendingRender = false;
  const rowChanged = d.k !== 'p' && d.mode === 'move' && d.row && d.row !== d.orig;
  if (e.type === 'pointercancel' || (d.na === d.a && d.nb === d.b && !rowChanged)) { render(); return; }
  const upd = d.k === 's' ? { ...d.item, date: ds(d.na), days: d.nb - d.na + 1, tech: rowChanged ? d.row : d.item.tech }
    : d.k === 'a' ? { ...d.item, start: ds(d.na), end: ds(d.nb), person: rowChanged ? d.row : d.item.person }
    : { ...d.item, start: ds(d.na), end: ds(d.nb) };
  await saveItem(d.k, upd, d.item);
}
board.addEventListener('pointerup', endDrag);
board.addEventListener('pointercancel', endDrag);

/* ---------- Klicks ---------- */
board.addEventListener('click', e => {
  if (suppressClick) { suppressClick = false; return; }
  const sec = e.target.closest('.sec[data-sec]');
  if (sec) { prefs.collapsed[sec.dataset.sec] = !prefs.collapsed[sec.dataset.sec]; savePrefs(); hideTip(); render(); return; }
  const hEl = e.target.closest('[data-h], [data-hw]');
  if (hEl) { showTip(hEl, e.clientX, e.clientY, true); return; }
  const el = e.target.closest('[data-p], [data-s], [data-a]');
  if (el) {
    const id = tipKey(el);
    if (isLocked() || lastPtr !== 'mouse') {
      if (!isLocked() && tipFor === id && tip.classList.contains('pinned')) { hideTip(); openEditor(el); }
      else showTip(el, e.clientX, e.clientY, true);
      return;
    }
    hideTip(); openEditor(el); return;
  }
  hideTip();
  const tr = e.target.closest('.track[data-tech]');
  if (tr && !isLocked()) {
    const day = G.lo + Math.floor((e.clientX - tr.getBoundingClientRect().left) / G.dw);
    openService(null, { tech: tr.dataset.tech, date: ds(day) });
  }
  const ta = e.target.closest('.track[data-person]');
  if (ta && !isLocked()) {
    const day = G.lo + Math.floor((e.clientX - ta.getBoundingClientRect().left) / G.dw);
    openAbsence(null, { person: ta.dataset.person, date: ds(day) });
  }
});
document.addEventListener('click', e => { if (!e.target.closest('#board') && !e.target.closest('#tip')) hideTip(); if (!e.target.closest('#filter')) $('#filter').open = false; });
function openEditor(el) {
  if (el.dataset.p) openProject(P(el.dataset.p));
  else if (el.dataset.a) openAbsence(AB(el.dataset.a));
  else openService(SV(el.dataset.s));
}

/* ---------- Mausrad-Zoom ---------- */
board.addEventListener('wheel', e => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const order = ['monat', 'woche', 'tag'], i = order.indexOf(prefs.zoom);
  const z = order[Math.max(0, Math.min(2, i + (e.deltaY < 0 ? 1 : -1)))];
  setZoom(z, e.clientX - board.getBoundingClientRect().left - G.lab);
}, { passive: false });

/* =====================================================================
   Speichern, Löschen, Rückgängig
   ===================================================================== */
async function api(method, url, body) {
  if (LOCAL) return LOKAL.api(method, url, body);
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText || 'Server nicht erreichbar');
  return j;
}
const undoStack = [];
const EP = { p: '/api/projects', s: '/api/services', a: '/api/absences' };
const ARR = { p: 'projects', s: 'services', a: 'absences' };
function applyLocal(t, obj, remove) {
  const arr = (DB[ARR[t]] ||= []);
  const i = arr.findIndex(x => x.uid === (remove ? remove : obj.uid));
  if (remove) { if (i >= 0) arr.splice(i, 1); }
  else if (i >= 0) arr[i] = obj; else arr.push(obj);
  render();
}
const label = (t, o) => t === 'p' ? `${o.nr} ${o.name}` : t === 's' ? `${o.nr || 'Einsatz'} ${o.kunde}` : `${o.art} ${o.person} (${fmt(dn(o.start))}–${fmt(dn(o.end))})`;
async function saveItem(t, obj, before) {
  try {
    const r = await api('POST', EP[t], obj);
    undoStack.push({ t, before: before ? structuredClone(before) : null, uid: r.uid });
    applyLocal(t, r);
    toast(`${before ? 'Gespeichert' : 'Angelegt'}: ${label(t, r)}`, { undo: true });
    return true;
  } catch (err) { toast('Fehler: ' + err.message, { err: true }); render(); return false; }
}
async function deleteItem(t, item) {
  const ok = await askDialog({ title: 'Wirklich löschen?', text: `„${label(t, item)}“ wird gelöscht.`,
    buttons: [{ label: 'Abbrechen', value: false, cancel: true }, { label: 'Löschen', value: true, cls: 'danger' }] });
  if (!ok) return false;
  try {
    await api('DELETE', EP[t] + '/' + item.uid);
    undoStack.push({ t, before: structuredClone(item), uid: item.uid });
    applyLocal(t, null, item.uid);
    toast(`Gelöscht: ${label(t, item)}`, { undo: true });
    return true;
  } catch (err) { toast('Fehler: ' + err.message, { err: true }); return false; }
}
async function undoLast() {
  const u = undoStack.pop();
  if (!u) { toast('Nichts zum Rückgängigmachen'); return; }
  try {
    if (u.before) { const r = await api('POST', EP[u.t], u.before); applyLocal(u.t, r); }
    else { await api('DELETE', EP[u.t] + '/' + u.uid); applyLocal(u.t, null, u.uid); }
    toast('Rückgängig gemacht');
  } catch (err) { toast('Fehler: ' + err.message, { err: true }); }
}
/* Rückfrage im eigenen Fenster (statt confirm – funktioniert auch in abgeschotteten Vorschaufenstern) */
function askDialog({ title, text, html = false, buttons, closable = true }) {
  return new Promise(ok => {
    const d = $('#dlgAsk'), box = $('#askBtns');
    $('#askTitle').textContent = title;
    if (html) $('#askText').innerHTML = text; else $('#askText').textContent = text;
    box.innerHTML = '<span class="sp"></span>';
    const done = v => { d.close(); ok(v); };
    buttons.forEach(b => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.onclick = () => done(b.value); box.appendChild(el);
    });
    d.oncancel = e => { e.preventDefault(); if (closable) { const c = buttons.find(b => b.cancel); done(c ? c.value : false); } };
    d.showModal(); box.lastElementChild.focus();
  });
}
/* Dialoge speichern per Knopf (kein Formular-Absenden) – Enter in einem Eingabefeld speichert ebenfalls */
function onSave(formId, handler) {
  const f = $('#' + formId);
  f.addEventListener('submit', e => e.preventDefault());
  const run = () => { if (!f.reportValidity()) return; handler({ target: f, preventDefault() {} }); };
  f.querySelector('[data-save]').addEventListener('click', run);
  f.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing && !['TEXTAREA', 'BUTTON', 'A'].includes(e.target.tagName) && e.target.type !== 'button') { e.preventDefault(); run(); }
  });
}
let toastT;
function toast(msg, { undo = false, err = false } = {}) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>` + (undo ? '<button class="btn sm" id="tUndo">↶ Rückgängig</button>' : '');
  t.className = 'toast on' + (err ? ' err' : '');
  if (undo) $('#tUndo').onclick = () => { t.classList.remove('on'); undoLast(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), undo ? 7000 : 3500);
}
function guardLocked() {
  if (LOCAL) { if (LOKAL.editing()) return false; LOKAL.requestEdit(); return true; }
  if (!locked) return false;
  toast('Bearbeitung gesperrt – mit 🔒 oder Taste L entsperren');
  return true;
}

/* =====================================================================
   Dialog: Projekt
   ===================================================================== */
let editP = null, pColor = PALETTE[0];
function nextPNr() {
  const nums = DB.projects.map(p => Number((p.nr.match(/(\d+)\s*$/) || [])[1])).filter(Boolean);
  return 'P-' + (nums.length ? Math.max(...nums) + 1 : 1001);
}
function renderSwatches() {
  $('#swatches').innerHTML = PALETTE.map(c => `<button type="button" data-c="${c}" class="${c === pColor ? 'on' : ''}" style="background:${c}" aria-label="Farbe ${c}"></button>`).join('') +
    `<input type="color" value="${pColor}" title="Eigene Farbe">`;
  $$('#swatches button').forEach(b => b.onclick = () => { pColor = b.dataset.c; renderSwatches(); });
  $('#swatches input').oninput = e => { pColor = e.target.value; $$('#swatches button').forEach(b => b.classList.remove('on')); };
}
function msRow(m = { d: '', t: '' }) {
  const r = document.createElement('div'); r.className = 'msrow';
  r.innerHTML = `<input type="date" value="${esc(m.d)}"><input type="text" maxlength="120" placeholder="Bezeichnung, z. B. Abnahme" value="${esc(m.t)}"><button type="button" class="btn sm danger" title="Entfernen">✕</button>`;
  r.querySelector('button').onclick = () => r.remove();
  $('#msList').appendChild(r);
}
function openProject(p) {
  if (guardLocked()) return;
  hideTip(); editP = p || null;
  const d = p || { nr: nextPNr(), name: '', kunde: '', ort: '', pl: '', start: ds(TODAY), end: ds(TODAY + 27), status: 'geplant', progress: 0, team: [], ms: [], note: '', color: PALETTE[DB.projects.length % PALETTE.length] };
  const E = $('#formP').elements;
  for (const k of ['nr', 'name', 'kunde', 'ort', 'pl', 'start', 'end', 'status', 'progress', 'note']) E[k].value = d[k] ?? '';
  E.team.value = (d.team || []).join(', ');
  $('#progVal').textContent = d.progress + ' %';
  pColor = d.color; renderSwatches();
  $('#msList').innerHTML = ''; (d.ms || []).forEach(msRow);
  $('#dlgPTitle').textContent = p ? `Projekt ${p.nr} bearbeiten` : 'Neues Projekt';
  $('#delP').hidden = !p; $('#errP').textContent = '';
  $('#dlgP').showModal();
  if (!p) E.name.focus();
}
$('#formP').elements.progress.addEventListener('input', e => { $('#progVal').textContent = e.target.value + ' %'; });
$('#msAdd').onclick = () => msRow();
onSave('formP', async e => {
  e.preventDefault();
  const E = e.target.elements;
  const o = { ...(editP || {}) };
  for (const k of ['nr', 'name', 'kunde', 'ort', 'pl', 'start', 'end', 'status', 'note']) o[k] = E[k].value.trim();
  o.progress = Number(E.progress.value);
  o.team = E.team.value.split(/[,;\n]/).map(s => s.trim()).filter(Boolean);
  o.ms = $$('#msList .msrow').map(r => ({ d: r.children[0].value, t: r.children[1].value.trim() })).filter(m => m.d);
  o.color = pColor;
  if (o.end < o.start) { $('#errP').textContent = 'Das Ende liegt vor dem Start.'; return; }
  if (await saveItem('p', o, editP)) $('#dlgP').close();
});
$('#formP').elements.start.addEventListener('change', e => {
  const E = $('#formP').elements; if (E.end.value && E.end.value < e.target.value) E.end.value = e.target.value;
});
$('#delP').onclick = async () => { if (editP && await deleteItem('p', editP)) $('#dlgP').close(); };

/* =====================================================================
   Dialog: Außeneinsatz
   ===================================================================== */
let editS = null;
function openService(s, preset = {}) {
  if (guardLocked()) return;
  hideTip(); editS = s || null;
  const d = s || { art: 'Wartung', kunde: '', ort: '', tech: preset.tech || DB.techs[0] || '', date: preset.date || ds(TODAY), days: 1, prio: 'normal', projekt: '', note: '' };
  $('#selProj').innerHTML = '<option value="">– kein Projekt –</option>' +
    [...DB.projects].sort((a, b) => a.nr.localeCompare(b.nr)).map(p => `<option value="${p.uid}">${esc(p.nr)} · ${esc(p.name)}</option>`).join('');
  const E = $('#formS').elements;
  for (const k of ['art', 'kunde', 'ort', 'tech', 'date', 'days', 'prio', 'projekt', 'note']) E[k].value = d[k] ?? '';
  $('#dlgSTitle').textContent = s ? `Außeneinsatz ${s.nr} bearbeiten` : 'Neuer Außeneinsatz';
  $('#delS').hidden = !s; $('#errS').textContent = ''; updateHolHint();
  $('#dlgS').showModal();
  if (!s) E.kunde.focus();
}
function updateHolHint() {
  const E = $('#formS').elements;
  if (!E.date.value) { $('#holHintS').innerHTML = ''; return; }
  const a = dn(E.date.value), l = holidaysBetween(a, a + Math.max(1, Number(E.days.value) || 1) - 1);
  $('#holHintS').innerHTML = l.map(h => `⚠ ${WD[dow(h.n)]} ${fmt(h.n)} ist <b>${esc(h.name)}</b> – ${h.reg ? 'Feiertag in: ' + h.reg.map(c => LAENDER[c]).join(', ') : 'bundesweiter Feiertag'}`).join('<br>');
}
['date', 'days'].forEach(k => $('#formS').elements[k].addEventListener('input', updateHolHint));
$('#selProj').addEventListener('change', e => {
  const p = P(e.target.value), E = $('#formS').elements;
  if (p) { if (!E.kunde.value) E.kunde.value = p.kunde; if (!E.ort.value) E.ort.value = p.ort; }
});
onSave('formS', async e => {
  e.preventDefault();
  const E = e.target.elements, o = { ...(editS || {}) };
  for (const k of ['art', 'kunde', 'ort', 'tech', 'date', 'prio', 'projekt', 'note']) o[k] = E[k].value.trim();
  o.days = Number(E.days.value) || 1;
  if (await saveItem('s', o, editS)) $('#dlgS').close();
});
$('#delS').onclick = async () => { if (editS && await deleteItem('s', editS)) $('#dlgS').close(); };

/* =====================================================================
   Dialog: Urlaub / Abwesenheit
   ===================================================================== */
let editA = null;
function openAbsence(x, preset = {}) {
  if (guardLocked()) return;
  hideTip(); editA = x || null;
  let d = x;
  if (!d) {
    const s = preset.date ? dn(preset.date) : TODAY, w = dow(s);
    const e = w >= 1 && w <= 5 ? s + (5 - w) : s;                // standardmäßig bis Freitag dieser Woche
    d = { person: preset.person || '', art: 'Urlaub', start: ds(s), end: ds(e), note: '' };
  }
  const E = $('#formA').elements;
  for (const k of ['person', 'art', 'start', 'end', 'note']) E[k].value = d[k] ?? '';
  $('#dlgATitle').textContent = x ? `${x.art} von ${x.person} bearbeiten` : 'Urlaub / Abwesenheit eintragen';
  $('#delA').hidden = !x; $('#errA').textContent = '';
  updateAbsInfo();
  $('#dlgA').showModal();
  if (!d.person) E.person.focus();
}
function updateAbsInfo() {
  const E = $('#formA').elements;
  if (!E.start.value || !E.end.value || E.end.value < E.start.value) { $('#absDays').textContent = '–'; $('#absHint').innerHTML = ''; return; }
  const a = dn(E.start.value), e = dn(E.end.value), pn = E.person.value.trim();
  $('#absDays').textContent = `${workdays(a, e)} Arbeitstage (${e - a + 1} Kalendertage)`;
  const svc = DB.services.filter(s => s.tech === pn && dn(s.date) <= e && dn(s.date) + s.days - 1 >= a);
  const ov = pn ? absOf(pn, a, e, editA?.uid) : [];
  $('#absHint').innerHTML = [
    ...svc.map(s => `⚠ Außeneinsatz am ${fmt(dn(s.date))} bei <b>${esc(s.kunde)}</b> ist ${esc(pn)} zugeteilt`),
    ...ov.map(o => `⚠ Überschneidet sich mit ${esc(o.art)} ${fmt(dn(o.start))}–${fmt(dn(o.end))}`),
  ].join('<br>');
}
['person', 'start', 'end'].forEach(k => $('#formA').elements[k].addEventListener('input', updateAbsInfo));
$('#formA').elements.start.addEventListener('change', e => {
  const E = $('#formA').elements; if (E.end.value && E.end.value < e.target.value) E.end.value = e.target.value; updateAbsInfo();
});
onSave('formA', async e => {
  e.preventDefault();
  const E = e.target.elements, o = { ...(editA || {}) };
  for (const k of ['person', 'art', 'start', 'end', 'note']) o[k] = E[k].value.trim();
  if (o.end < o.start) { $('#errA').textContent = '„Bis“ liegt vor „Von“.'; return; }
  if (await saveItem('a', o, editA)) $('#dlgA').close();
});
$('#delA').onclick = async () => { if (editA && await deleteItem('a', editA)) $('#dlgA').close(); };

/* =====================================================================
   Einstellungen, Hilfe
   ===================================================================== */
function openSettings() {
  const E = $('#formSet').elements;
  if (LOCAL) LOKAL.renderSettings();
  E.techs.value = DB.techs.join('\n'); E.employees.value = (DB.employees || []).join('\n'); E.idle.value = prefs.idle; E.lockStart.value = prefs.lockStart ? '1' : '0';
  $('#dlgSet').showModal();
}
onSave('formSet', async e => {
  e.preventDefault();
  const E = e.target.elements;
  prefs.idle = Math.max(0, Number(E.idle.value) || 0); prefs.lockStart = E.lockStart.value === '1'; savePrefs();
  const techs = E.techs.value.split('\n').map(s => s.trim()).filter(Boolean);
  if (techs.join('\n') !== DB.techs.join('\n')) {
    try { DB.techs = await api('PUT', '/api/techs', { techs }); } catch (err) { toast('Fehler: ' + err.message, { err: true }); return; }
  }
  const employees = E.employees.value.split('\n').map(s => s.trim()).filter(Boolean);
  if (employees.join('\n') !== (DB.employees || []).join('\n')) {
    try { DB.employees = await api('PUT', '/api/employees', { employees }); } catch (err) { toast('Fehler: ' + err.message, { err: true }); return; }
  }
  $('#dlgSet').close(); render(); toast('Einstellungen gespeichert');
});
$$('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

/* ---------- Sperre & Wandmodus ---------- */
function toggleLock() {
  if (LOCAL) { if (LOKAL.editing()) LOKAL.endEdit(); else LOKAL.requestEdit(); return; }
  locked = !locked; hideTip(); updateButtons(); render(); toast(locked ? '🔒 Bearbeitung gesperrt' : '🔓 Bearbeitung freigegeben'); }
let wakeLock = null;
async function keepAwake() {
  try { if (prefs.wall && 'wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch {}
}
function toggleWall() {
  prefs.wall = !prefs.wall; savePrefs(); updateButtons();
  if (prefs.wall) { document.documentElement.requestFullscreen?.().catch(() => {}); keepAwake(); }
  else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); wakeLock?.release().catch(() => {}); }
  render();
}
document.addEventListener('visibilitychange', keepAwake);

/* ---------- Leerlauf: zurück zu „Heute“, Datumswechsel ---------- */
let lastAct = Date.now(), idleDone = true;
function activity() { lastAct = Date.now(); idleDone = false; }
['keydown', 'wheel'].forEach(t => document.addEventListener(t, activity, { passive: true, capture: true }));
setInterval(() => {
  const t = localToday();
  if (t !== TODAY) { TODAY = t; if (!LOCAL && !dialogOpen()) { location.reload(); return; } render(); }   // täglich frisch laden (Server-Variante)
  if (!idleDone && prefs.idle > 0 && Date.now() - lastAct > prefs.idle * 60000 && !document.querySelector('dialog[open]') && !drag) {
    idleDone = true; hideTip(); $('#filter').open = false;
    if ($('#search').value) { $('#search').value = ''; render(); }
    board.scrollTo({ top: 0 }); scrollToday(true);
  }
}, 20000);

/* ---------- Tastatur ---------- */
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const tag = e.target.tagName;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) { if (e.key === 'Escape') e.target.blur(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (!guardLocked()) undoLast(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'ArrowLeft') { e.preventDefault(); nav(-1, e.shiftKey); }
  else if (k === 'ArrowRight') { e.preventDefault(); nav(1, e.shiftKey); }
  else if (k === 'h' || k === 'H' || k === 'Home') scrollToday(true);
  else if (k === '1') setZoom('tag'); else if (k === '2') setZoom('woche'); else if (k === '3') setZoom('monat');
  else if (k === 'n' || k === 'N') { e.preventDefault(); openProject(); }
  else if (k === 'e' || k === 'E') { e.preventDefault(); openService(); }
  else if (k === 'u' || k === 'U') { e.preventDefault(); openAbsence(); }
  else if (k === 'l' || k === 'L') toggleLock();
  else if (k === 'f' || k === 'F') toggleWall();
  else if (k === '/') { e.preventDefault(); $('#search').focus(); }
  else if (k === '?') $('#dlgHelp').showModal();
  else if (k === 'Escape') hideTip();
});

/* ---------- Schaltflächen ---------- */
$$('#zoom .btn').forEach(b => b.onclick = () => setZoom(b.dataset.zoom));
$('#prev').onclick = () => nav(-1); $('#next').onclick = () => nav(1); $('#today').onclick = () => scrollToday(true);
$('#newP').onclick = () => openProject(); $('#newS').onclick = () => openService(); $('#newA').onclick = () => openAbsence();
$('#lock').onclick = toggleLock; $('#wall').onclick = toggleWall;
$('#settings').onclick = openSettings; $('#help').onclick = () => $('#dlgHelp').showModal();
let searchT; $('#search').addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(() => render(), 150); });
$('#filterbox').addEventListener('change', e => {
  const st = e.target.dataset.st; if (!st) return;
  prefs.filter[st] = e.target.checked; savePrefs(); render();
});

/* =====================================================================
   Verbindung zum Server (Live-Updates)
   ===================================================================== */
let offlineSince = null;
function setLive(on) {
  const l = $('#live'); l.classList.toggle('off', !on);
  l.title = on ? 'Verbindung zum Server: live' : 'Verbindung zum Server: getrennt';
  if (!on && offlineSince === null) offlineSince = Date.now();
  if (on && offlineSince !== null) {
    const lange = Date.now() - offlineSince > 60000;
    offlineSince = null; $('#offline').hidden = true;
    // Nach längerer Unterbrechung (z. B. Server-Neustart/Update) Seite frisch laden – aber nie mitten in einer Eingabe
    if (lange) reloadWhenIdle();
  }
}
function dialogOpen() { return !!document.querySelector('dialog[open]') || !!drag; }
function reloadWhenIdle() {
  if (!dialogOpen()) { location.reload(); return; }
  setTimeout(reloadWhenIdle, 5000);
}
// Hinweis auf der Tafel, wenn die Verbindung länger als 10 Sekunden fehlt
setInterval(() => { if (offlineSince !== null && Date.now() - offlineSince > 10000) $('#offline').hidden = false; }, 2000);

function receive(data) {
  if (G && data.version === DB.version && data.updated === DB.updated) return;
  DB = data; render();
}
let es = null;
function connect() {
  es = new EventSource('/api/events');
  es.onmessage = ev => { setLive(true); receive(JSON.parse(ev.data)); };
  es.onerror = () => {
    setLive(false);
    // EventSource verbindet sich meist selbst neu – falls nicht, nach 5 s neu aufbauen
    if (es.readyState === EventSource.CLOSED) { es.close(); setTimeout(connect, 5000); }
  };
}
// Sicherheitsnetz, falls Live-Updates im Netz blockiert werden
if (!LOCAL) setInterval(async () => { try { const d = await api('GET', '/api/data'); setLive(true); receive(d); } catch { setLive(false); } }, 30000);

/* ---------- Bedienung wie ein Programm: kein Kontextmenü, kein „Alles markieren“ außerhalb von Eingabefeldern ---------- */
const isField = el => el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);
document.addEventListener('contextmenu', e => { if (!isField(e.target)) e.preventDefault(); });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !isField(e.target)) e.preventDefault(); }, true);

$('#ver').textContent = 'Version ' + VERSION;
$('#ver').title = 'Projekt-Plantafel Version ' + VERSION + ' vom ' + VERSION_DATUM;
$('#helpVer').textContent = 'Projekt-Plantafel · Version ' + VERSION + ' vom ' + VERSION_DATUM + (LOCAL ? ' · zentrale Variante' : ' · Server-Variante');
updateButtons();
if (prefs.wall) keepAwake();
if (LOCAL) LOKAL.start(); else connect();
