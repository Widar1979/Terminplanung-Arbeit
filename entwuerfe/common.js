// ===== Gemeinsame Beispieldaten & Hilfsfunktionen für alle drei Entwürfe =====
const TODAY = new Date(2026, 10, 11);
const PROJECTS = [
  { id:'P-2611', short:'WEB', name:'Neubau Lagerhalle Weber', kunde:'Weber Logistik GmbH', ort:'Neuss, Hafenstr. 12', pl:'M. Schulz', start:'2026-10-26', end:'2026-12-18', color:'#3b82f6', progress:45, status:'läuft', team:['T. Becker','L. Hoffmann','S. Yilmaz'],
    ms:[{d:'2026-11-13',t:'Rohbau-Abnahme'},{d:'2026-12-11',t:'Inbetriebnahme Elektro'}], note:'Kran ab KW 47 verfügbar' },
  { id:'P-2614', short:'SCH', name:'Sanierung Schule Nord', kunde:'Stadt Düsseldorf', ort:'Düsseldorf, Nordstr. 5', pl:'C. Braun', start:'2026-11-02', end:'2026-12-04', color:'#22c55e', progress:30, status:'läuft', team:['K. Wagner','A. Neumann'],
    ms:[{d:'2026-11-20',t:'Zwischenabnahme'}], note:'Arbeiten nur 7–15 Uhr (Schulbetrieb)' },
  { id:'P-2618', short:'PUM', name:'Steuerung Pumpstation', kunde:'Stadtwerke Ratingen', ort:'Ratingen, Am Wasserwerk 3', pl:'M. Schulz', start:'2026-11-09', end:'2026-11-27', color:'#f59e0b', progress:20, status:'läuft', team:['S. Yilmaz','D. Richter'],
    ms:[{d:'2026-11-25',t:'FAT Steuerung'}], note:'Schaltschrank-Lieferung 16.11.' },
  { id:'P-2620', short:'BRA', name:'Retrofit Linie 3', kunde:'Brandt Kunststoffe AG', ort:'Krefeld, Industriering 40', pl:'C. Braun', start:'2026-11-16', end:'2026-12-23', color:'#a855f7', progress:0, status:'geplant', team:['L. Hoffmann','K. Wagner'],
    ms:[{d:'2026-11-16',t:'Kick-off vor Ort'},{d:'2026-12-21',t:'SAT'}], note:'Stillstand Linie 3 nur KW 49–51' },
  { id:'P-2622', short:'HAF', name:'Bürogebäude Hafen', kunde:'Rheinblick Immobilien', ort:'Düsseldorf, Speditionstr. 9', pl:'M. Schulz', start:'2026-10-19', end:'2026-11-20', color:'#ec4899', progress:80, status:'kritisch', team:['T. Becker','A. Neumann'],
    ms:[{d:'2026-11-20',t:'Übergabe'}], note:'Verzug 3 Tage – Material fehlt' },
  { id:'P-2625', short:'KLI', name:'Modernisierung Klinikum', kunde:'Klinikum West', ort:'Mönchengladbach, Parkweg 1', pl:'C. Braun', start:'2026-11-23', end:'2026-12-11', color:'#14b8a6', progress:0, status:'geplant', team:['S. Yilmaz','A. Neumann'],
    ms:[{d:'2026-12-11',t:'Abnahme TÜV'}], note:'Hygieneunterweisung erforderlich' },
  { id:'P-2627', short:'MOL', name:'Kälteanlage Molkerei', kunde:'Molkerei Lindenhof', ort:'Viersen, Lindenallee 22', pl:'M. Schulz', start:'2026-11-30', end:'2026-12-31', color:'#ef4444', progress:0, status:'geplant', team:['T. Becker','K. Wagner'],
    ms:[], note:'Angebot angenommen 04.11.' },
];
const SERVICES = [
  { id:'S-1038', art:'Wartung',            kunde:'Bäckerei Hansen',       ort:'Neuss, Marktplatz 2',       tech:'J. Krämer',  date:'2026-11-03', days:1, prio:'normal' },
  { id:'S-1040', art:'Störungsbehebung',   kunde:'Autohaus Mertens',      ort:'Kaarst, Ringstr. 77',       tech:'M. Özdemir', date:'2026-11-05', days:1, prio:'hoch' },
  { id:'S-1041', art:'Störungsbehebung',   kunde:'Stadtwerke Mettmann',   ort:'Mettmann, Talstr. 10',      tech:'J. Krämer',  date:'2026-11-11', days:1, prio:'hoch' },
  { id:'S-1042', art:'Prüfung DGUV V3',    kunde:'Druckerei Färber',      ort:'Düsseldorf, Kölner Str. 3', tech:'D. Richter', date:'2026-11-12', days:2, prio:'normal' },
  { id:'S-1043', art:'Wartung',            kunde:'Hotel Rheinterrasse',   ort:'Düsseldorf, Rheinufer 8',   tech:'M. Özdemir', date:'2026-11-13', days:1, prio:'normal' },
  { id:'S-1045', art:'Inbetriebnahme',     kunde:'Fitness Arena',         ort:'Meerbusch, Sportweg 1',     tech:'J. Krämer',  date:'2026-11-17', days:2, prio:'normal' },
  { id:'S-1046', art:'Notdienst',          kunde:'Supermarkt Kolbe',      ort:'Neuss, Hauptstr. 140',      tech:'M. Özdemir', date:'2026-11-19', days:1, prio:'hoch' },
  { id:'S-1047', art:'Wartung',            kunde:'Weber Logistik GmbH',   ort:'Neuss, Hafenstr. 12',       tech:'D. Richter', date:'2026-11-24', days:1, prio:'normal' },
  { id:'S-1049', art:'Prüfung DGUV V3',    kunde:'Kita Sonnenschein',     ort:'Ratingen, Blumenweg 4',     tech:'J. Krämer',  date:'2026-11-26', days:1, prio:'normal' },
  { id:'S-1050', art:'Wartung',            kunde:'Klinikum West',         ort:'Mönchengladbach, Parkweg 1',tech:'M. Özdemir', date:'2026-12-01', days:2, prio:'normal' },
  { id:'S-1052', art:'Störungsbehebung',   kunde:'Brauhaus Schumacher',   ort:'Düsseldorf, Oststr. 123',   tech:'D. Richter', date:'2026-12-03', days:1, prio:'hoch' },
  { id:'S-1053', art:'Wartung',            kunde:'Autohaus Mertens',      ort:'Kaarst, Ringstr. 77',       tech:'J. Krämer',  date:'2026-12-08', days:1, prio:'normal' },
];
const TECHS = ['J. Krämer','D. Richter','M. Özdemir'];
const MONTAGE = ['T. Becker','L. Hoffmann','S. Yilmaz','K. Wagner','A. Neumann'];

const DAY = 864e5;
const WD = ['So','Mo','Di','Mi','Do','Fr','Sa'];
const MON = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
function D(s){ const [y,m,d]=s.split('-').map(Number); return new Date(y,m-1,d); }
function addDays(dt,n){ const x=new Date(dt); x.setDate(x.getDate()+n); return x; }
function diff(a,b){ return Math.round((b-a)/DAY); }
function fmt(dt){ return String(dt.getDate()).padStart(2,'0')+'.'+String(dt.getMonth()+1).padStart(2,'0')+'.'; }
function fmtY(s){ const d=D(s); return fmt(d)+d.getFullYear(); }
function isWE(dt){ return dt.getDay()===0||dt.getDay()===6; }
function same(a,b){ return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate(); }
function kw(dt){ const t=new Date(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate())); const n=t.getUTCDay()||7; t.setUTCDate(t.getUTCDate()+4-n); const y=new Date(Date.UTC(t.getUTCFullYear(),0,1)); return Math.ceil(((t-y)/DAY+1)/7); }
function proj(id){ return PROJECTS.find(p=>p.id===id); }
const STATUS_COLOR = { 'läuft':'#22c55e', 'geplant':'#94a3b8', 'kritisch':'#ef4444' };

// ===== Tooltip (Maus-Hover + Touch-Tap) =====
function tipProject(p){
  const dur = diff(D(p.start),D(p.end))+1;
  return `<div class="tt-head" style="border-color:${p.color}"><span class="tt-id" style="background:${p.color}">${p.id}</span>${p.name}</div>
  <table>
   <tr><td>Kunde</td><td>${p.kunde}</td></tr>
   <tr><td>Ort</td><td>${p.ort}</td></tr>
   <tr><td>Projektleitung</td><td>${p.pl}</td></tr>
   <tr><td>Laufzeit</td><td>${fmtY(p.start)} – ${fmtY(p.end)} (${dur} Tage)</td></tr>
   <tr><td>Status</td><td><span class="dot" style="background:${STATUS_COLOR[p.status]}"></span>${p.status}</td></tr>
   <tr><td>Team</td><td>${p.team.join(', ')}</td></tr>
   ${p.ms.length?`<tr><td>Meilensteine</td><td>${p.ms.map(m=>'◆ '+fmt(D(m.d))+' '+m.t).join('<br>')}</td></tr>`:''}
   <tr><td>Hinweis</td><td>${p.note}</td></tr>
  </table>
  <div class="tt-prog"><div style="width:${p.progress}%;background:${p.color}"></div></div><div class="tt-foot">Fortschritt ${p.progress}%</div>`;
}
function tipService(s){
  return `<div class="tt-head svc"><span class="tt-id svcid">🔧 ${s.id}</span>Außeneinsatz · ${s.art}</div>
  <table>
   <tr><td>Kunde</td><td>${s.kunde}</td></tr>
   <tr><td>Adresse</td><td>${s.ort}</td></tr>
   <tr><td>Techniker</td><td>${s.tech}</td></tr>
   <tr><td>Termin</td><td>${fmtY(s.date)}${s.days>1?' – '+fmtY(addDays(D(s.date),s.days-1).toISOString().slice(0,10)):''}</td></tr>
   <tr><td>Dauer</td><td>${s.days} ${s.days>1?'Tage':'Tag'}</td></tr>
   <tr><td>Priorität</td><td>${s.prio==='hoch'?'<b style="color:#f87171">HOCH</b>':'normal'}</td></tr>
  </table>`;
}
(function(){
  const css = `.tt{position:fixed;z-index:9999;max-width:420px;background:#0f1420;border:2px solid #5b6a8a;border-radius:10px;padding:12px 14px;color:#e8eef9;font-size:14px;box-shadow:0 12px 40px rgba(0,0,0,.6);pointer-events:none;opacity:0;transition:opacity .12s}
  .tt.on{opacity:1}.tt-head{font-weight:700;font-size:16px;padding-bottom:8px;margin-bottom:8px;border-bottom:3px solid;display:flex;gap:8px;align-items:center}
  .tt-head.svc{border-color:#fb923c}.tt-id{font-size:12px;padding:2px 6px;border-radius:4px;color:#000;font-weight:800}.svcid{background:#fb923c}
  .tt table{border-collapse:collapse}.tt td{padding:2px 10px 2px 0;vertical-align:top}.tt td:first-child{color:#8fa0bf;white-space:nowrap}
  .tt-prog{height:8px;background:#26304a;border-radius:4px;margin-top:10px;overflow:hidden}.tt-prog div{height:100%}.tt-foot{font-size:12px;color:#8fa0bf;margin-top:4px}
  .dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}`;
  const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
  const tt=document.createElement('div'); tt.className='tt';
  document.addEventListener('DOMContentLoaded',()=>document.body.appendChild(tt));
  function show(el,x,y){
    const p=el.dataset.p, s=el.dataset.s; if(!p&&!s) return;
    tt.innerHTML = p? tipProject(proj(p)) : tipService(SERVICES.find(v=>v.id===s));
    tt.classList.add('on'); place(x,y);
  }
  function place(x,y){ const r=tt.getBoundingClientRect(); let L=x+18,T=y+18;
    if(L+r.width>innerWidth-8) L=x-r.width-18; if(T+r.height>innerHeight-8) T=y-r.height-18; tt.style.left=Math.max(8,L)+'px'; tt.style.top=Math.max(8,T)+'px'; }
  document.addEventListener('mouseover',e=>{ const el=e.target.closest('[data-p],[data-s]'); if(el) show(el,e.clientX,e.clientY); else tt.classList.remove('on'); });
  document.addEventListener('mousemove',e=>{ if(tt.classList.contains('on')) place(e.clientX,e.clientY); });
  document.addEventListener('touchstart',e=>{ const el=e.target.closest('[data-p],[data-s]'); const t=e.touches[0]; if(el) show(el,t.clientX,t.clientY); else tt.classList.remove('on'); },{passive:true});
})();
