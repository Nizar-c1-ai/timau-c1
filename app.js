/* AS Timau C1 – Team Hub · app logic */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const store={get(k,d){try{const v=localStorage.getItem('timau_'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('timau_'+k,JSON.stringify(v))}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmtD=(d,o)=>new Date(d+'T12:00').toLocaleDateString('de-CH',o||{weekday:'short',day:'2-digit',month:'2-digit'});
const res=m=>m.s[0]>m.s[1]?'W':m.s[0]<m.s[1]?'L':'D';
const RL={W:'S',D:'U',L:'N'};
const mn=x=>parseInt(x);
const shortName=n=>{const p=SQUAD.find(x=>x.n===n);if(p&&p.short)return p.short;const parts=n.split(' ');return parts[0]==='Hüseyin'?parts[parts.length-1]:parts[0]};
const NAV=[['spiele','Spiele'],['kader','Kader'],['aufstellung','Aufstellung'],['gegner','Gegner'],['termine','Termine'],['training','Training'],['taktik','Taktik'],['rankhof','Rankhof'],['team','Team']];


/* ---------- live data (auto-update from FVNWS via GitHub Action) ---------- */
const EXCLUDE=['Murat Savut','Metehan Kagan','Furkan Tutumlu','Nayher Gebreyesus','Aras Inekci','Alexander Michaele','Alexander Vornicel','Yavuz Selim Aytekin','Nikoloz Metreveli','Bljin Mustafi'];
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
const findP=n=>SQUAD.find(p=>norm(p.n)===norm(n));
let LIVE=null;let STAFF=[];
const posFull=pk=>PK[pk]||pk;
const ABR_FULL={'Tor':'TW','Verteidigung rechtsaussen':'RV','Verteidigung rechts':'RV','Verteidigung linksaussen':'LV','Verteidigung links':'LV','Innenverteidigung rechts':'IV','Innenverteidigung links':'IV','Verteidigung mitte':'IV','Libero':'LIB','Mittelfeld defensiv':'DM','Mittelfeld defensiv rechts':'DM','Mittelfeld defensiv links':'DM','Mittelfeld':'ZM','Mittelfeld rechtsinnen':'ZM','Mittelfeld linksinnen':'ZM','Mittelfeld rechtsaussen':'RM','Mittelfeld linksaussen':'LM','Mittelfeld links':'LM','Mittelfeld rechts':'RM','Flügel rechts':'RF','Flügel links':'LF','Flügel':'F','Mittelsturm':'ST','Sturmspitze':'ST','Sturmspitze rechts':'ST','Sturmspitze links':'ST','Hängende Spitze':'HS'};
const abbr=pk=>ABBR[pk]||ABR_FULL[posFull(pk)]||'';
function autoNote(m){
  const sc={};m.E.filter(e=>e[1]==='t'&&(e[2]==='g'||e[2]==='p')).forEach(e=>sc[e[3]]=(sc[e[3]]||0)+1);
  const list=Object.entries(sc).sort((a,b)=>b[1]-a[1]).map(([n,c])=>shortName(n)+(c>1?' ('+c+')':''));
  const r=res(m);const head=r==='W'?'Sieg':r==='L'?'Niederlage':'Unentschieden';
  return `${head} ${m.s[0]}:${m.s[1]} ${m.h?'zu Hause':'auswärts'}. `+(list.length?'Tore Timau: '+list.join(', ')+'.':'Keine Timau-Torschützen im Spielbericht.')+' (automatisch aktualisiert)';
}
async function loadLive(){
  try{
    const r=await fetch('live.json',{cache:'no-store'});if(!r.ok)return;
    const L=await r.json();if(!L||!L.matches||!L.matches.length||!L.table||!L.table.length)return;
    LIVE=L;
    const notes={};M.forEach(m=>notes[m.nr]=m.note);
    const nm=L.matches.map(m=>Object.assign({},m,{note:notes[m.nr]||null}));
    nm.forEach(m=>{if(!m.note)m.note=autoNote(m)});
    M.splice(0,M.length,...nm);
    TABLE.splice(0,TABLE.length,...L.table);
    if(L.results&&L.results.length)GR.splice(0,GR.length,...L.results);
    const today=new Date().toISOString().slice(0,10);
    const extra=UP.filter(u=>!u.official&&(u.tag==='amber'||u.keep)&&u.d>=today);
    UP.splice(0,UP.length,...(L.upcoming||[]),...extra);UP.sort((a,b)=>(a.d+a.t).localeCompare(b.d+b.t));
    // new opponents get an automatic profile
    TABLE.forEach((t,i)=>{if(isTimauName(t[0])||OPP[t[0]])return;const rank=i+1;
      const sc={};M.filter(m=>m.o===t[0]).forEach(m=>m.E.filter(e=>e[1]==='o'&&(e[2]==='g'||e[2]==='p')).forEach(e=>sc[e[3]]=(sc[e[3]]||0)+1));
      OPP[t[0]]={th:rank<=2?5:rank<=3?4:rank<=5?3:rank<=7?2:1,coach:'–',keys:Object.keys(sc).length?Object.entries(sc).sort((a,b)=>b[1]-a[1]).map(([n,c])=>`${n}: ${c} Tor${c>1?'e':''} gegen uns`):['Noch kein direktes Duell'],
        how:`${rank}. Platz mit ${t[7]} Punkten, ${t[5]} Tore (${t[2]}S ${t[3]}U ${t[4]}N).`,plan:'Automatisch erstelltes Profil, der Trainer ergänzt die Details.'}});
    // Kader vom Verband (club.football.ch) – bestimmt, wer im Team ist
    if(L.kader&&L.kader.players&&L.kader.players.length){
      const tok=n=>norm(n).split(' ').sort().join(' ');
      const OUT=['Murat Savut']; // nicht mehr im Team, obwohl noch auf der Verbandsliste
      const allNames=[];M.forEach(m=>{m.L.forEach(x=>allNames.push(x[1]));(m.B||[]).forEach(n=>allNames.push(n))});
      const G={'Tor':'TOR','Verteidigung':'ABW','Mittelfeld':'MF','Sturm':'ANG'};
      const ns=[];
      L.kader.players.forEach(k=>{if(OUT.some(o=>tok(o)===tok(k.name)))return;
        const known=SQUAD.find(p=>tok(p.n)===tok(k.name));
        if(known){known._grp=k.group;if(k.group==='Tor')known.l='TOR';ns.push(known);return}
        const mb=allNames.find(n=>tok(n)===tok(k.name));
        const parts=k.name.split(' ');const guess=parts.length===2?parts[1]+' '+parts[0]:k.name;
        ns.push({n:mb||guess,nr:k.nr||'–',l:G[k.group]||'ROT',pos:'offen',_grp:k.group,role:'Im Kader laut Verband'});
      });
      ns.sort((a,b)=>SQUAD.indexOf(a)<0?1:SQUAD.indexOf(b)<0?-1:SQUAD.indexOf(a)-SQUAD.indexOf(b));
      SQUAD.splice(0,SQUAD.length,...ns);
      STAFF=L.kader.staff||[];
    } else {
    // ohne Kaderliste: Spieler aus den letzten Matchblättern ergänzen
    M.filter(m=>m.k!=='T').slice(-3).forEach(m=>{m.L.forEach(([nr,n,pk])=>{if(!findP(n)&&!EXCLUDE.some(x=>norm(x)===norm(n)))SQUAD.push({n,nr,l:posFull(pk)==='Tor'?'TOR':'ROT',pos:posFull(pk),role:'Neu im Kader (automatisch erkannt)'})});
      (m.B||[]).forEach(n=>{if(!findP(n)&&!EXCLUDE.some(x=>norm(x)===norm(n)))SQUAD.push({n,nr:'–',l:'ROT',pos:'offen',role:'Neu im Kader (automatisch erkannt)'})})});
    }
  }catch(e){}
}
const isTimauName=s=>/Timau/i.test(s);
const timauShort=n=>{const m=(n||'').match(/Timau Basel\s+([A-D])$/);return m?'Timau '+m[1]:'AS Timau'};

async function boot(){
await loadLive();
anonymize();
/* ---------- stats per player ---------- */
const ST={};SQUAD.forEach(p=>ST[p.n]={st:0,bench:0,g:0,cap:0});
M.filter(m=>m.k!=='T').forEach(m=>{
  const get=n=>{const p=n==='André'?findP("André D'alessandro Altamirano Alvarez"):findP(n);return p?ST[p.n]:null};
  m.L.forEach(([nr,n,pk,c])=>{const s=get(n);if(s){s.st++;if(c)s.cap++}});
  (m.B||[]).forEach(n=>{const s=get(n);if(s)s.bench++});
  m.E.filter(e=>e[1]==='t'&&(e[2]==='g'||e[2]==='p')).forEach(e=>{const s=get(e[3]);if(s)s.g++});
});
const league=M.filter(m=>m.k==='M');
// Positionen automatisch aus den offiziellen Matchblättern
const PLBL=f=>({'Tor':'Tor','Innenverteidigung rechts':'IV','Innenverteidigung links':'IV','Verteidigung mitte':'IV','Libero':'Libero','Verteidigung rechtsaussen':'RV','Verteidigung rechts':'RV','Verteidigung linksaussen':'LV','Verteidigung links':'LV','Mittelfeld defensiv':'DM','Mittelfeld defensiv rechts':'DM','Mittelfeld defensiv links':'DM','Mittelfeld':'ZM','Mittelfeld rechtsinnen':'ZM','Mittelfeld linksinnen':'ZM','Mittelfeld rechtsaussen':'RM','Mittelfeld rechts':'RM','Mittelfeld linksaussen':'LM','Mittelfeld links':'LM','Flügel rechts':'Flügel rechts','Flügel links':'Flügel links','Mittelsturm':'Sturm','Sturmspitze':'Sturm','Sturmspitze rechts':'Sturm','Sturmspitze links':'Sturm','Hängende Spitze':'Hängende Spitze'})[f]||f;
(function(){const cnt={};M.filter(m=>m.k!=='T').forEach(m=>m.L.forEach(([nr,n,pk])=>{const p=findP(n);if(!p)return;const l=PLBL(posFull(pk));(cnt[p.n]=cnt[p.n]||{})[l]=(cnt[p.n][l]||0)+1;p._nr=nr}));
  SQUAD.forEach(p=>{const c=cnt[p.n];if(!c){if(p.pos==='offen'&&p._grp&&p._grp!=='-')p.pos=({Verteidigung:'Abwehr'})[p._grp]||p._grp;return}const top=Object.entries(c).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);p.pos=(p.posExtra?[top[0],p.posExtra]:top.slice(0,2)).filter((v,i,s)=>v&&s.indexOf(v)===i).join(' · ');if(p.nr==='–'&&p._nr)p.nr=p._nr})})();
if(STAFF.length){const fl=n=>{const p=n.split(' ');return p.length>1?p.slice(1).join(' ')+' '+p[0]:n};
  $('#staff').innerHTML=STAFF.map(s=>`<span class="tag blue">${esc(s.role.replace('/in',''))}: ${esc(fl(s.name))}</span>`).join(' ');
  const tr=STAFF.filter(s=>/Trainer|Coach/.test(s.role)).map(s=>fl(s.name));const fe=document.getElementById('ftrainer');if(fe)fe.textContent='Trainer: '+tr.join(', ');
  if(LIVE.kader.updated)$('#kaderStand').textContent='Kaderliste vom Verband, Stand '+new Date(LIVE.kader.updated).toLocaleDateString('de-CH')+'.'}
if(LIVE){const d=new Date(LIVE.updated);$('#stand').textContent='Automatisch aktualisiert: '+d.toLocaleDateString('de-CH')+' '+d.toLocaleTimeString('de-CH',{hour:'2-digit',minute:'2-digit'});if(LIVE.group)$('#tabLabel').textContent='Tabelle · '+LIVE.group}

/* ---------- nav ---------- */
$('#navlinks').innerHTML=NAV.map(([k,l])=>`<li><a href="#${k}" data-k="${k}">${l}</a></li>`).join('');
$('#mmenu').innerHTML=NAV.map(([k,l],i)=>`<a href="#${k}" style="--i:${i}">${l}</a>`).join('');
$('#burger').onclick=()=>document.body.classList.toggle('menu-open');
$$('#mmenu a').forEach(a=>a.onclick=()=>document.body.classList.remove('menu-open'));

/* ---------- hero chip + stats ---------- */
(function(){
  const u=UP.find(x=>x.tag!=='amber')||{d:new Date().toISOString().slice(0,10),t:'',o:'Noch kein Termin',what:'Spielplan folgt'},dt=new Date(u.d+'T12:00');
  $('#nextchip').innerHTML=`<div class="d"><b>${dt.getDate()}</b><span>${dt.toLocaleDateString('de-CH',{month:'short'}).toUpperCase()}</span></div><div><span class="mono">Nächstes Spiel · ${u.t}</span><strong>vs ${esc(u.o)}</strong><span class="small muted">${u.what}${/Heim/.test(u.where||'')?' · Rankhof':''}</span></div>`;
  const me=TABLE.find(t=>isTimauName(t[0]))||['',0,0,0,0,'0:0',0,0];const rank=TABLE.indexOf(me)+1;
  const scorers=new Set();league.forEach(m=>m.E.filter(e=>e[1]==='t'&&(e[2]==='g'||e[2]==='p')).forEach(e=>scorers.add(e[3])));
  $('#stats').innerHTML=[
    [String(rank),'.','Tabellenplatz'],[String(me[7]),'','Punkte'],[me[5].split(':')[0],'','Tore erzielt'],[String(scorers.size),'','Verschiedene Torschützen'],
  ].map((s,i)=>`<div class="rv" style="--i:${i}"><b><span data-count="${s[0]}">0</span>${s[1]}</b><span class="mono">${s[2]}</span></div>`).join('')+
  `<div class="rv" style="--i:4"><span class="mono">Form · letzte 5</span><div class="form" style="margin-top:12px">${league.slice(-5).map(m=>`<div class="fd ${res(m)}">${RL[res(m)]}</div>`).join('')}</div></div>`;
  const ins=[
    ['5','#6ee7a0','Fester Kern = stabil','Seit dem 6.9. mit Baran, Nizar, Arvanit oder Leo, Anastacio, Marko oder Edson und Seker: 7:0, 5:4, 14:3, 3:3, 4:4.'],
    ['3','#ff9aa5','Hohe Niederlagen mit Lücken','0:7, 0:10 und 4:6 kamen jeweils mit 7–9 Abwesenden oder Spielern, die nicht im Kader standen.'],
    ['16','var(--gold)','Späte Gegentore','16 von 37 Gegentoren nach der 60. Minute. Gegen Möhlin stand es in der 49. Minute 3:3, am Ende 4:6.'],
    ['1','var(--blue3)','Den Leader geärgert','Ausser Oberdorf hat nur Timau Kaiseraugst Punkte abgenommen. Die Top 3 sind schlagbar.']
  ];
  $('#insights').innerHTML=ins.map((x,i)=>`<div class="rv" style="--i:${i}"><b class="n" style="color:${x[1]}" data-count="${x[0]}">0</b><h4>${x[2]}</h4><p class="small muted">${x[3]}</p></div>`).join('');
})();

/* ---------- pitch svgs ---------- */
const LINES=`<svg class="lines" viewBox="0 0 68 100" preserveAspectRatio="none" fill="none" stroke="rgba(255,255,255,.4)" stroke-width=".3"><rect x="2" y="2" width="64" height="96" rx="1"/><line x1="2" y1="50" x2="66" y2="50"/><circle cx="34" cy="50" r="8"/><rect x="15" y="2" width="38" height="15"/><rect x="25" y="2" width="18" height="5.5"/><rect x="15" y="83" width="38" height="15"/><rect x="25" y="92.5" width="18" height="5.5"/></svg>`;
const HLINES=`<svg class="lines" viewBox="0 0 20 36" preserveAspectRatio="none" fill="none" stroke="rgba(255,255,255,.5)" stroke-width=".12"><rect x=".6" y=".6" width="18.8" height="34.8"/><line x1=".6" y1="18" x2="19.4" y2="18"/><circle cx="10" cy="18" r="2.6"/><path d="M4 .6 a6 6 0 0 0 12 0"/><path d="M4 35.4 a6 6 0 0 1 12 0"/></svg>`;

/* ---------- matches ---------- */
const IMGS=['img/rankhof-stand.webp','img/rankhof-river.webp','img/rankhof-aerial.webp'];
let mFilter='all',mSel=10;
function renderMatches(){
  const list=M.filter(m=>mFilter==='all'||m.k===mFilter).slice().reverse();
  $('#mcar').innerHTML=list.map((m,i)=>{const r=res(m);
    return `<article class="mcard ${m.id===mSel?'on':''}" data-id="${m.id}" style="--mbg:url(${m.h?IMGS[0]:IMGS[1+(m.id%2)]})">
      <div class="top"><span class="mono">${fmtD(m.d)} · ${{M:'Liga',C:'Cup',T:'Test'}[m.k]}</span><span class="res ${r}">${RL[r]}</span></div>
      <h3>${m.h?'vs':'@'} ${esc(m.o)}</h3>
      <div class="sc ${r}">${m.s[0]}:${m.s[1]}</div>
      <div class="meta"><span class="small muted">${m.h?'Heim · Rankhof':'Auswärts'} · HZ ${m.ht[0]}:${m.ht[1]}</span><span class="mono" style="color:#fff">Details ↗</span></div></article>`}).join('');
  $$('.mcard').forEach(el=>el.onclick=()=>{mSel=+el.dataset.id;$$('.mcard').forEach(x=>x.classList.toggle('on',x===el));renderDetail(true)});
}
function renderDetail(scroll){
  const m=M.find(x=>x.id===mSel),r=res(m);
  const chips=m.L.map(([nr,n,pk,c])=>{const [x,y]=POS[posFull(pk)]||[50,50];return `<div class="chip ${posFull(pk)==='Tor'?'gk':''}" style="left:${x}%;top:${y}%"><div class="dot">${nr}</div><div class="nm">${esc(shortName(n))}${c?' ©':''}</div><div class="ps">${abbr(pk)}</div></div>`}).join('');
  const ev=m.E.length?m.E.map(e=>{const cls=e[2]==='y'?'y':e[1];const lbl=e[2]==='y'?'Gelbe Karte':e[2]==='og'?'Eigentor':e[2]==='p'?'Penalty':'Tor';
    return `<div class="tl ${cls}"><span class="min">${e[0]}'</span><span><b>${esc(e[3])}</b><br><small>${lbl} · ${e[1]==='t'?'Timau':esc(m.o)}</small></span><span class="sc">${e[4]}</span></div>`}).join(''):'<p class="small muted">Keine Torschützen im Spielbericht.</p>';
  $('#mdetail').innerHTML=`
   <div class="md-head"><div><div class="mono">${{M:'Meisterschaft · Gruppe 3',C:'Junioren C Cup · Runde 1',T:'Trainingsspiel'}[m.k]} · ${fmtD(m.d,{weekday:'long',day:'numeric',month:'long'})} · ${m.t}</div>
     <h3>${m.h?'AS Timau – '+esc(m.o):esc(m.o)+' – AS Timau'}</h3><div class="small muted">${esc(m.pl)} · Spielnr. ${m.nr}</div></div>
     <div class="bigsc" style="color:${r==='W'?'#6ee7a0':r==='L'?'#ff8a96':'#fff'}">${m.h?m.s[0]+':'+m.s[1]:m.s[1]+':'+m.s[0]}</div></div>
   <div class="note">${esc(m.note)}</div>
   <div class="md">
     <div><div class="mono kicker">Startelf Timau</div><div class="pitch" style="max-width:420px">${LINES}${chips}</div></div>
     <div><div class="mono kicker">Spielverlauf</div><div class="timeline">${ev}</div>
       <div class="mono kicker" style="margin-top:22px">Ersatzbank</div><div class="pills">${(m.B||[]).map(n=>`<span class="tag">${esc(n)}</span>`).join('')||'–'}</div>
       <div class="mono kicker" style="margin-top:18px">Abwesend</div><div class="pills">${m.A===null?'<span class="small muted">Nicht im Spielbericht erfasst</span>':m.A.length?m.A.map(n=>`<span class="tag loss">${esc(n)}</span>`).join(''):'<span class="small muted">Niemand eingetragen</span>'}</div>
       <p class="small muted" style="margin-top:18px">Trainer: Ali Baki, Salman Yarasir · Quelle: offizieller Spielbericht FVNWS</p></div>
   </div>`;
  if(scroll)$('#mdetail').scrollIntoView({behavior:'smooth',block:'start'});
}
$$('#mfilter button').forEach(b=>b.onclick=()=>{$$('#mfilter button').forEach(x=>x.classList.remove('on'));b.classList.add('on');mFilter=b.dataset.f;renderMatches()});
$$('[data-car]').forEach(b=>b.onclick=()=>{const c=document.getElementById(b.dataset.car);const w=c.firstElementChild?c.firstElementChild.getBoundingClientRect().width+14:300;c.scrollBy({left:w*+b.dataset.d,behavior:'smooth'})});

$('#table').innerHTML='<tr><th>#</th><th>Team</th><th class="n">Sp</th><th class="n">S</th><th class="n">U</th><th class="n">N</th><th class="n">Tore</th><th class="n">Pkt</th></tr>'+
 TABLE.map((t,i)=>`<tr class="${t[0].includes('Timau')?'me':''}"><td>${i+1}</td><td>${esc(t[0])}</td><td class="n">${t[1]}</td><td class="n">${t[2]}</td><td class="n">${t[3]}</td><td class="n">${t[4]}</td><td class="n">${t[5]}</td><td class="n"><b>${t[7]}</b></td></tr>`).join('');
(function(){
  const bins=[0,0,0,0,0,0].map(()=>({f:0,a:0}));
  league.forEach(m=>m.E.forEach(e=>{if(!['g','p','og'].includes(e[2]))return;const i=Math.min(5,Math.floor((mn(e[0])-1)/15));bins[i][e[1]==='t'?'f':'a']++}));
  const mx=Math.max(...bins.map(b=>Math.max(b.f,b.a)));const lab=['1–15','16–30','31–45','46–60','61–75','76–90+'];
  $('#minChart').innerHTML=bins.map((b,i)=>`<div class="mcol"><div class="pair"><div class="b" style="--h:${b.f/mx*100}%;--i:${i};background:var(--win)"><em>${b.f}</em></div><div class="b" style="--h:${b.a/mx*100}%;--i:${i};background:var(--loss)"><em>${b.a}</em></div></div><span>${lab[i]}</span></div>`).join('');
  const sc=SQUAD.map(p=>({n:p.n,g:ST[p.n].g})).filter(x=>x.g).sort((a,b)=>b.g-a.g);const max=sc[0].g;
  $('#topScorers').innerHTML=sc.map(x=>`<div class="hbar"><span>${esc(shortName(x.n))}</span><div class="bar"><i style="--w:${x.g/max*100}%"></i></div><b style="text-align:right;font-family:var(--mono)">${x.g}</b></div>`).join('');
})();

/* ---------- kader ---------- */
function renderKader(f){
  $('#players').innerHTML=SQUAD.filter(p=>f==='all'||p.l===f).map((p,i)=>{const s=ST[p.n];
    return `<article class="pc rv ${p.l==='TOR'?'gk':''}" style="--i:${i%4}"><div class="bignr">${p.nr}</div><img class="crestbg" src="img/logo.webp" alt="">
      <span class="mono pos">${esc(p.pos)}</span>
      <h3>${esc(p.n)}<small>${esc(p.role)}</small></h3>
      <div class="st"><div><b>${s.st}</b><span>Starts</span></div><div><b>${s.g}</b><span>Tore</span></div><div><b>${s.bench}</b><span>Bank</span></div>${s.cap?`<div><b>${s.cap}×</b><span>Captain</span></div>`:''}</div></article>`}).join('');
  observe($$('#players .rv'));
}
$$('#kfilter button').forEach(b=>b.onclick=()=>{$$('#kfilter button').forEach(x=>x.classList.remove('on'));b.classList.add('on');renderKader(b.dataset.f)});

/* ---------- lineup builder ---------- */
const FORMS={
 out:{
  '4-3-3':{slots:[['TW',50,90],['RV',84,71],['IV',63,77],['IV',37,77],['LV',16,71],['DM',50,61],['ZM',68,46],['ZM',32,46],['RF',83,23],['ST',50,14],['LF',17,23]],
   def:['Baran Bakar','Leo Ljekaj','Arvanit Dermaku','Nizar Garrab','Marko Michael Anello','Hüseyin Seker',"André D'alessandro Altamirano Alvarez",'Deniz Yarasir','Robert Faraone','Hüseyin Can Enhas','Miran Kabakci'],
   t:'4-3-3 · Grundordnung',x:'Das System, das ihr am meisten gespielt habt. Seker sichert vor der Abwehr ab, André und Deniz verbinden. Enhas spielt zentral für Murat, Robert und Miran kommen über die Flügel. Die Aussenverteidiger schieben nie beide gleichzeitig nach vorne.'},
  '4-1-4-1':{slots:[['TW',50,90],['RV',84,72],['IV',63,77],['IV',37,77],['LV',16,72],['DM',50,62],['RM',84,42],['ZM',63,45],['ZM',37,45],['LM',16,42],['ST',50,14]],
   def:['Baran Bakar','Leo Ljekaj','Arvanit Dermaku','Nizar Garrab','Marko Michael Anello','Hüseyin Seker','Robert Faraone',"André D'alessandro Altamirano Alvarez",'Deniz Yarasir','Miran Kabakci','Hüseyin Can Enhas'],
   t:'4-1-4-1 · Gegen die Top 3',x:'Gegen den Ball zwei Viererketten mit Seker dazwischen, so bleibt das Zentrum dicht. Gut gegen Kaiseraugst, Oberdorf und Wallbach, und um eine Führung ab der 60. Minute zu halten.'},
  '4-2-3-1':{slots:[['TW',50,90],['RV',84,72],['IV',63,77],['IV',37,77],['LV',16,72],['DM',63,61],['DM',37,61],['ZOM',50,40],['RF',83,30],['LF',17,30],['ST',50,13]],
   def:['Baran Bakar','Edson Samba Mango Baldé','Arvanit Dermaku','Nizar Garrab','Marko Michael Anello','Hüseyin Seker','Deniz Yarasir','Miran Kabakci','Robert Faraone','Hüseyin Can Enhas',"André D'alessandro Altamirano Alvarez"],
   t:'4-2-3-1 · Doppelsechs',x:'Seker und Deniz geben Stabilität. Miran ist die Nummer 10 zwischen den Linien. André läuft als Spitze und presst früh.'},
  '4-4-2':{slots:[['TW',50,90],['RV',84,72],['IV',63,77],['IV',37,77],['LV',16,72],['RM',85,45],['ZM',62,50],['ZM',38,50],['LM',15,45],['ST',63,16],['ST',37,16]],
   def:['Baran Bakar','Leo Ljekaj','Arvanit Dermaku','Anastacio Antonio Cuenda','Marko Michael Anello','Edson Samba Mango Baldé','Hüseyin Seker','Deniz Yarasir','Miran Kabakci','Robert Faraone','Hüseyin Can Enhas'],
   t:'4-4-2 · Zwei Spitzen',x:'Robert und Enhas zusammen vorne, gut bei einem Rückstand. Anastacio spielt innen gegen kopfballstarke Gegner und bei Standards.'}
 },
 hall:{
  '1-2-1':{slots:[['TW',50,88],['Fixo',50,66],['Ala',80,43],['Ala',20,43],['Pivot',50,18]],def:['Baran Bakar','Nizar Garrab','Robert Faraone','Miran Kabakci','Hüseyin Can Enhas'],
   t:'1-2-1 Raute · Standard',x:'Der Fixo (Nizar) sichert ab, die Alas geben Breite, der Pivot (Enhas) behauptet und legt ab. Block B als Vorschlag: Arvanit Fixo, André und Deniz Alas, Lamik Pivot.'},
  '2-2':{slots:[['TW',50,88],['Abwehr',70,64],['Abwehr',30,64],['Angriff',70,27],['Angriff',30,27]],def:['Baran Bakar','Nizar Garrab','Arvanit Dermaku','Robert Faraone','Hüseyin Can Enhas'],
   t:'2-2 Box · Sicher aufbauen',x:'Zwei bauen hinten auf, zwei bleiben vorne. Einfach und stabil, gut gegen Pressing.'},
  '3-1':{slots:[['TW',50,88],['Rechts',78,56],['Fixo',50,64],['Links',22,56],['Pivot',50,20]],def:['Baran Bakar','Leo Ljekaj','Nizar Garrab','Marko Michael Anello','Hüseyin Can Enhas'],
   t:'3-1 · Führung halten',x:'Drei hinten machen das Zentrum dicht. In der Schlussphase den Ball laufen lassen, der Pivot hält Bälle fest.'}
 }
};
let lMode=store.get('lmode','out'),lForm=store.get('lform_'+lMode,lMode==='out'?'4-3-3':'1-2-1');
if(!FORMS[lMode][lForm])lForm=Object.keys(FORMS[lMode])[0];
const getLineup=()=>store.get('lu_'+lMode+'_'+lForm,FORMS[lMode][lForm].def.slice());
function renderLineup(){
  $$('#modeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.m===lMode));
  const F=FORMS[lMode];
  $('#formSeg').innerHTML=Object.keys(F).map(k=>`<button data-f="${k}" class="${k===lForm?'on':''}">${k}</button>`).join('');
  $$('#formSeg button').forEach(b=>b.onclick=()=>{lForm=b.dataset.f;store.set('lform_'+lMode,lForm);renderLineup()});
  const f=F[lForm],lu=getLineup();
  const opts=sel=>`<option value="">–</option>`+SQUAD.map(p=>`<option ${p.n===sel?'selected':''} value="${esc(p.n)}">${p.nr} ${esc(shortName(p.n))}</option>`).join('');
  const p=$('#lpitch');p.className='pitch'+(lMode==='hall'?' hall':'');p.style.maxWidth=lMode==='hall'?'400px':'560px';
  p.innerHTML=(lMode==='hall'?HLINES:LINES)+f.slots.map(([lab,x,y],i)=>`<div class="chip ${lab==='TW'?'gk':''}" style="left:${x}%;top:${y}%"><div class="dot">${(SQUAD.find(q=>q.n===lu[i])||{}).nr||'?'}</div><select data-i="${i}" aria-label="${lab}">${opts(lu[i])}</select><div class="ps">${lab}</div></div>`).join('');
  $$('#lpitch select').forEach(s=>s.onchange=()=>{const l=getLineup();l[+s.dataset.i]=s.value;store.set('lu_'+lMode+'_'+lForm,l);renderLineup()});
  $('#fKick').textContent=lMode==='out'?'System · 11 gegen 11':'System · Halle 4+1';
  $('#fTitle').textContent=f.t;$('#fText').textContent=f.x;
  const used=new Set(lu);
  $('#lbench').innerHTML=SQUAD.filter(q=>!used.has(q.n)).map(q=>`<span class="tag">${q.nr} ${esc(shortName(q.n))}</span>`).join('');
  const dup=lu.filter((n,i)=>n&&lu.indexOf(n)!==i);$('#lmsg').textContent=dup.length?'⚠ Doppelt: '+dup.map(shortName).join(', '):'';
}
$$('#modeSeg button').forEach(b=>b.onclick=()=>{lMode=b.dataset.m;store.set('lmode',lMode);lForm=store.get('lform_'+lMode,lMode==='out'?'4-3-3':'1-2-1');renderLineup()});
$('#lreset').onclick=()=>{store.set('lu_'+lMode+'_'+lForm,FORMS[lMode][lForm].def.slice());renderLineup()};
$('#lcopy').onclick=async()=>{const f=FORMS[lMode][lForm],lu=getLineup();const txt=`AS Timau C1 – ${lForm}\n`+f.slots.map((s,i)=>`${s[0]}: ${lu[i]||'–'}`).join('\n');
  try{await navigator.clipboard.writeText(txt);$('#lmsg').textContent='Kopiert ✓'}catch(e){$('#lmsg').textContent='Kopieren nicht möglich'}};

/* ---------- opponents ---------- */
function oppResults(team){return GR.filter(g=>g[0]===team||g[1]===team).map(g=>{const home=g[0]===team,us=home?g[2]:g[3],them=home?g[3]:g[2];return{vs:home?g[1]:g[0],home,us,them,r:us>them?'W':us<them?'L':'D'}})}
(function(){
  const teams=TABLE.filter(t=>!t[0].includes('Timau'));
  $('#ocar').innerHTML=teams.map(t=>{const o=OPP[t[0]],rank=TABLE.indexOf(t)+1,h2h=M.filter(m=>m.o===t[0]&&m.k!=='T');
    return `<article class="oc"><div class="rk">${rank}</div>
      <div style="display:flex;gap:10px;align-items:center"><span class="mono">${rank}. Platz · ${t[7]} Pkt</span><div class="threat" title="Gefahr">${[1,2,3,4,5].map(i=>`<i class="${i<=o.th?'f':''}"></i>`).join('')}</div></div>
      <h3>${esc(t[0])}</h3><p>${esc(o.how)}</p>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div class="pills">${h2h.map(m=>`<span class="rrow" style="border:0;padding:0"><span class="s ${res(m)}">${m.k==='C'?'Cup ':''}${m.s[0]}:${m.s[1]}</span></span>`).join('')}</div>
        <button class="btn" data-opp="${esc(t[0])}">Details <span class="ar">↗</span></button></div></article>`}).join('');
  $$('[data-opp]').forEach(b=>b.onclick=()=>openOpp(b.dataset.opp));
})();
function openOpp(name){
  const o=OPP[name],rs=oppResults(name),t=TABLE.find(x=>x[0]===name);
  $('#dcontent').innerHTML=`<div class="mono kicker">Gegnerprofil · ${TABLE.indexOf(t)+1}. Platz</div><h2 style="font-size:clamp(30px,5vw,46px);font-weight:400">${esc(name)}</h2>
   <p class="small muted" style="margin-top:6px">Trainer: ${esc(o.coach)} · ${t[5]} Tore · ${t[2]}S ${t[3]}U ${t[4]}N · ${t[7]} Punkte</p>
   <div class="mono kicker" style="margin-top:28px">Wie sie spielen</div><p style="color:#d2d8e4">${esc(o.how)}</p>
   <div class="mono kicker" style="margin-top:22px">Unser Plan</div><p style="color:#d2d8e4">${esc(o.plan)}</p>
   <div class="mono kicker" style="margin-top:22px">Aufpassen auf</div><ul class="dots small">${o.keys.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>
   <div class="mono kicker" style="margin-top:22px">Alle Resultate · Herbst 2026</div>
   ${rs.map(x=>`<div class="rrow" style="${x.vs.includes('Timau')?'font-weight:700;color:#fff':''}"><span>${x.home?'vs':'@'} ${esc(x.vs.replace('AS Timau Basel a','AS Timau'))}</span><span class="s ${x.r}">${x.us}:${x.them}</span></div>`).join('')}
   <p class="small muted" style="margin-top:18px">Nur belegte Fakten aus den offiziellen Spielberichten.</p>`;
  $('#drawer').classList.add('open');document.body.style.overflow='hidden';
}
/* ---------- Hallenturniere: Ablauf + Gegner nach Gefahr ---------- */
const LIGA_LV=l=>{l=l||'';return /junior league|ccjl/i.test(l)?5:/promotion/i.test(l)?4:/1\.\s*St/i.test(l)?3:/2\.\s*St/i.test(l)?2:/3\.\s*St/i.test(l)?1:null};
const OUR_LIGA='1. Stärkeklasse';
function turTeams(T){
  const names=[];const add=n=>{if(n&&!/^(sieger|verlierer|gewinner|\d\.)/i.test(n)&&!names.some(x=>norm(x)===norm(n)))names.push(n)};
  (T.teams||[]).forEach(t=>add(t.n));(T.spiele||[]).forEach(g=>{add(g.a);add(g.b)});
  const me=TABLE.find(t=>isTimauName(t[0]));
  const fromTable=n=>{const r=TABLE.find(t=>norm(t[0])===norm(n))||(isTimauName(n)?me:null);
    return r?{liga:OUR_LIGA,platz:TABLE.indexOf(r)+1,sp:r[1],s:r[2],u:r[3],nl:r[4],tore:r[5],pkt:r[7]}:{}};
  const score=t=>{const lv=LIGA_LV(t.liga);if(lv===null&&!t.sp)return null;
    let s=(lv===null?3:lv)*1.2;
    if(t.sp){const [f,a]=String(t.tore||'0:0').split(':').map(Number);s+=t.pkt/t.sp+Math.max(-5,Math.min(5,(f-a)/t.sp))*.25}else s+=1.5;
    return s};
  const all=names.map(n=>{const given=(T.teams||[]).find(t=>norm(t.n)===norm(n))||{n};const t=Object.assign({},fromTable(n),given,{n});t.sc=score(t);t.us=isTimauName(n);return t});
  const usT=all.find(t=>t.us)||Object.assign({n:'AS Timau'},fromTable('Timau'),{us:true});usT.sc=usT.sc==null?score(usT):usT.sc;
  const opp=all.filter(t=>!t.us);
  const known=opp.filter(t=>t.sc!==null).sort((a,b)=>b.sc-a.sc);
  known.forEach((t,i)=>t.th=known.length===1?3:5-Math.round(i/(known.length-1)*4));
  return{opp:[...known,...opp.filter(t=>t.sc===null)],us:usT};
}
function ligaTxt(l){const lv=LIGA_LV(l),our=LIGA_LV(OUR_LIGA);if(lv===null)return'';const d=lv-our;
  return d===0?'gleiche Stufe wie wir':d>0?(d===1?'eine Stufe höher als wir':d+' Stufen höher als wir'):(d===-1?'eine Stufe tiefer als wir':(-d)+' Stufen tiefer als wir')}
function openTur(id){
  const T=TURNIERE[id];if(!T)return;
  const {opp,us}=turTeams(T);
  const games=(T.spiele||[]).slice().sort((a,b)=>(a.t||'').localeCompare(b.t||''));
  const ours=games.filter(g=>isTimauName(g.a)||isTimauName(g.b));
  const today=new Date().toISOString().slice(0,10),now=new Date().toTimeString().slice(0,5);
  const nextOurs=T.d===today?ours.find(g=>g.sa==null&&(g.t||'')>=now):null;
  const sn=n=>esc(isTimauName(n)?timauShort(n):n);
  const row=(g,hl)=>{const played=g.sa!=null&&g.sb!=null;const mine=isTimauName(g.a)||isTimauName(g.b);
    let r='';if(played&&mine){const u=isTimauName(g.a)?g.sa:g.sb,o=isTimauName(g.a)?g.sb:g.sa;r=u>o?'W':u<o?'L':'D'}
    return `<div class="rrow" style="${mine?'font-weight:700;color:#fff;':''}${hl?'background:rgba(59,123,255,.14);border-radius:10px;padding-left:8px;padding-right:8px':''}">
      <span><span class="mono" style="display:inline-block;min-width:52px">${esc(g.t||'–')}</span>${sn(g.a)} – ${sn(g.b)}${g.feld?` <span class="small muted">· Feld ${esc(g.feld)}</span>`:''}${g.gr?` <span class="small muted">· Gr. ${esc(g.gr)}</span>`:''}${hl?' <span class="tag blue">als Nächstes</span>':''}</span>
      <span class="s ${r}">${played?g.sa+':'+g.sb:''}</span></div>`};
  // Gruppentabellen aus gespielten Gruppenspielen + wie weit jedes Team gekommen ist
  const KO=['Achtelfinal','Viertelfinal','Halbfinal','Platz','Spiel um','Final'];
  const isKO=g=>g.runde&&KO.some(k=>norm(g.runde).startsWith(norm(k)));
  const grp={};games.filter(g=>!isKO(g)).forEach(g=>{const k=g.gr||'';grp[k]=grp[k]||{};
    [g.a,g.b].forEach(n=>grp[k][n]=grp[k][n]||{n,sp:0,p:0,f:0,a:0});
    if(g.sa==null||g.sb==null)return;const A=grp[k][g.a],B=grp[k][g.b];A.sp++;B.sp++;A.f+=g.sa;A.a+=g.sb;B.f+=g.sb;B.a+=g.sa;
    if(g.sa>g.sb)A.p+=3;else if(g.sa<g.sb)B.p+=3;else{A.p++;B.p++}});
  const grpHtml=Object.keys(grp).some(k=>Object.values(grp[k]).some(t=>t.sp))?Object.keys(grp).sort().map(k=>{const h2h=(x,y)=>{const g=games.find(g=>!isKO(g)&&g.sa!=null&&g.sb!=null&&((g.a===x.n&&g.b===y.n)||(g.a===y.n&&g.b===x.n)));if(!g)return 0;const gx=g.a===x.n?g.sa:g.sb,gy=g.a===x.n?g.sb:g.sa;return gy-gx};
    const rows=Object.values(grp[k]).sort((x,y)=>y.p-x.p||h2h(x,y)||(y.f-y.a)-(x.f-x.a)||y.f-x.f);
    return `<div class="mono kicker" style="margin-top:20px">${k?'Gruppe '+esc(k):'Tabelle'}</div>${rows.map((t,i)=>`<div class="rrow" style="${isTimauName(t.n)?'font-weight:700;color:#fff':''}"><span>${i+1}. ${sn(t.n)}</span><span class="mono small">${t.sp} Sp · ${t.f}:${t.a} · <b>${t.p} Pkt</b></span></div>`).join('')}`}).join(''):'';
  const stage={};games.filter(isKO).forEach(g=>{const r=KO.find(k=>norm(g.runde).startsWith(norm(k)));
    [g.a,g.b].forEach(n=>{if(n&&!/^(sieger|verlierer|1\.|2\.|3\.|4\.)/i.test(n))stage[n]=(r==='Platz'||r==='Spiel um')?'im '+g.runde:'im '+r});
    if(r==='Final'&&g.sa!=null&&g.sb!=null&&g.sa!==g.sb)stage[g.sa>g.sb?g.a:g.b]='Turniersieger 🏆'});
  const koHtml=Object.keys(stage).length?`<div class="mono kicker" style="margin-top:26px">So weit sind die Teams</div>${Object.entries(stage).map(([n,s])=>`<div class="rrow" style="${isTimauName(n)?'font-weight:700;color:#fff':''}"><span>${sn(n)}</span><span class="tag ${/sieger/i.test(s)?'amber':'blue'}">${esc(s)}</span></div>`).join('')}`:'';
  const rowR=(g,hl)=>row(g,hl).replace('<span><span class="mono"',`<span>${isKO(g)?`<span class="tag amber" style="margin-right:6px">${esc(g.runde)}</span>`:''}<span class="mono"`);
  const dots=th=>`<div class="threat" title="Gefahr">${[1,2,3,4,5].map(i=>`<i class="${th&&i<=th?'f':''}"></i>`).join('')}</div>`;
  const cmp=t=>{if(t.sc==null||us.sc==null)return'';const d=t.sc-us.sc;return d>.6?'Laut Statistik stärker als wir.':d<-.6?'Laut Statistik schwächer als wir.':'Laut Statistik etwa auf Augenhöhe.'};
  const stat=t=>t.sp?`${t.platz?t.platz+'. Platz · ':''}${t.pkt} Pkt aus ${t.sp} Spielen · ${t.s}S ${t.u}U ${t.nl}N · Tore ${t.tore}`:'Noch keine Statistik';
  const oppHtml=opp.length?opp.map((t,i)=>{const lab=t.sc==null?'':(i===0&&opp.filter(x=>x.sc!=null).length>1)?'<span class="tag loss">am gefährlichsten</span>':(us.sc!=null&&t.sc<us.sc-.6)?'<span class="tag win">weniger gefährlich</span>':'';
    return `<div class="card" style="padding:16px;margin-top:10px"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap">
      <h3 style="font-size:19px;font-weight:500">${esc(t.n)}</h3><div style="display:flex;gap:8px;align-items:center">${lab}${dots(t.th)}</div></div>
      <p class="small" style="color:#cfd6e3;margin-top:6px">Spielt in: <b>${esc(t.liga||'unbekannt')}</b>${ligaTxt(t.liga)?' ('+ligaTxt(t.liga)+')':''}</p>
      <p class="small muted" style="margin-top:4px">${esc(stat(t))}${cmp(t)?' · '+cmp(t):''}</p>${t.notiz?`<p class="small" style="color:#d2d8e4;margin-top:6px">${esc(t.notiz)}</p>`:''}</div>`}).join('')
    :'<p class="small muted">Die Gegner stehen fest, sobald die Teilnehmerliste veröffentlicht ist.</p>';
  $('#dcontent').innerHTML=`<div class="mono kicker">Hallenturnier · ${fmtD(T.d,{weekday:'long',day:'numeric',month:'long'})}${T.kat?' · '+esc(T.kat):''}</div>
   <h2 style="font-size:clamp(28px,5vw,42px);font-weight:400">${esc(T.name)}</h2>
   <p class="small muted" style="margin-top:6px">📍 ${esc(T.ort)}</p>
   ${games.length?'':`<p style="color:#d2d8e4;margin-top:10px">${esc(T.status||'')}</p>`}
   ${(T.infos||[]).length?`<div class="mono kicker" style="margin-top:22px">Wichtig</div><ul class="dots small">${T.infos.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
   ${T.updated?`<p class="small muted" style="margin-top:6px">Zuletzt aktualisiert: ${new Date(T.updated).toLocaleString('de-CH',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}${T.quelle?` · <a href="${esc(T.quelle)}" target="_blank" rel="noopener" style="color:var(--blue3)">Quelle</a>`:''}</p>`:''}
   ${T.d===today&&games.length?'<p class="small" style="color:var(--blue3);margin-top:8px">● Live: Diese Ansicht lädt sich am Turniertag alle 2 Minuten neu.</p>':''}
   ${koHtml}
   ${ours.length?`<div class="mono kicker" style="margin-top:26px">Unsere Spiele</div>${ours.map(g=>rowR(g,g===nextOurs)).join('')}`:''}
   ${grpHtml}
   ${games.length?`<div class="mono kicker" style="margin-top:26px">Ganzer Ablauf</div>${games.map(g=>rowR(g,false)).join('')}`:''}
   <div class="mono kicker" style="margin-top:26px">Gegner · von gefährlich bis weniger gefährlich</div>${oppHtml}${opp.some(t=>t.sc==null)?'<p class="small muted" style="margin-top:10px">Bei Teams ohne Striche fehlen Liga und Statistik noch. Sie werden ergänzt, sobald sie bekannt sind.</p>':''}
   <p class="small muted" style="margin-top:18px">Gefahr = Liga-Stufe plus Punkte und Tordifferenz pro Spiel aus der Meisterschaft draussen (11 gegen 11). In der Halle kann es anders laufen.</p>`;
  $('#drawer').classList.add('open');document.body.style.overflow='hidden';curTur=id;
}
let curTur=null;
// Live-Resultate vom Turnier (turnier.json, wird am Turniertag automatisch von turnieragenda.ch geholt)
async function loadTurLive(){
  if(typeof TURNIERE==='undefined')return false;
  try{const r=await fetch('turnier.json',{cache:'no-store'});if(!r.ok)return false;const J=await r.json();
    const T=J&&TURNIERE[J.tid];if(!T||!Array.isArray(J.spiele)||!J.spiele.length)return false;
    let ch=false;J.spiele.forEach(x=>{const g=(T.spiele||[]).find(g=>g.nr===x.nr);if(!g)return;
      ['a','b','sa','sb','t'].forEach(k=>{if(x[k]!==undefined&&x[k]!==null&&x[k]!==''&&g[k]!==x[k]){g[k]=x[k];ch=true}})});
    if(J.updated&&J.updated!==T.updated){T.updated=J.updated;ch=true}
    if(ch&&curTur&&$('#drawer').classList.contains('open'))openTur(curTur);
    return ch}catch(e){return false}
}
loadTurLive();
// Am Turniertag: neue Daten (Resultate, Halbfinal …) alle 2 Minuten nachladen
setInterval(async()=>{
  const today=new Date().toISOString().slice(0,10);
  if(typeof TURNIERE==='undefined'||!Object.values(TURNIERE).some(T=>T.d===today))return;
  try{const txt=await fetch('data.js',{cache:'no-store'}).then(r=>r.text());
    const fresh=new Function(txt+';return typeof TURNIERE!=="undefined"?TURNIERE:null')();
    if(fresh&&JSON.stringify(fresh)!==JSON.stringify(TURNIERE)){Object.keys(fresh).forEach(k=>TURNIERE[k]=fresh[k]);
      if(curTur&&$('#drawer').classList.contains('open'))openTur(curTur)}
  }catch(e){}
  await loadTurLive();
},120000);
const closeDrawer=()=>{$('#drawer').classList.remove('open');document.body.style.overflow=''};
$('#drawer .bk').onclick=closeDrawer;$('#drawer .x').onclick=closeDrawer;
addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});

/* ---------- events ---------- */
(function(){
  const today=new Date(new Date().toDateString());
  const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const tr=[];(typeof TRAININGS!=='undefined'?TRAININGS:[]).forEach(T=>{let d=new Date(Math.max(today,new Date(T.from+'T00:00')));
    while(d.getDay()!==T.wd)d.setDate(d.getDate()+1);for(let k=0;k<2;k++){tr.push({d:iso(d),t:T.t,what:T.what,o:T.o,where:T.where,tag:'win'});d.setDate(d.getDate()+7)}});
  const sure=[...UP.filter(u=>u.tag!=='amber'),...tr].sort((a,b)=>(a.d+(a.t||'')).localeCompare(b.d+(b.t||'')));
  const maybe=UP.filter(u=>u.tag==='amber');
  const list=[...sure,...maybe];
  $('#events').innerHTML=list.map((u,i)=>{const dt=new Date(u.d+'T12:00'),days=Math.round((dt-today)/864e5);
    const lbl=dt.toLocaleDateString('de-CH',{weekday:'short'}).replace('.','')+' · '+dt.toLocaleDateString('de-CH',{month:'long'})+(u.t?' · '+u.t:'');
    const cls=u.tag==='amber'?'amber':u.tag==='win'?'win':'blue';
    const T=u.tid&&typeof TURNIERE!=='undefined'?TURNIERE[u.tid]:null;
    let tinfo='';if(T){const og=(T.spiele||[]).filter(g=>isTimauName(g.a)||isTimauName(g.b)).sort((a,b)=>(a.t||'').localeCompare(b.t||''));
      tinfo=og.length?`<span class="small" style="color:#cfd6e3">Erstes Spiel ${esc(og[0].t)}: ${esc(timauShort(isTimauName(og[0].a)?og[0].a:og[0].b))} gegen ${esc(isTimauName(og[0].a)?og[0].b:og[0].a)}</span>`:'';
      tinfo+=`<span class="btn" style="align-self:flex-start;margin-top:8px">Ablauf &amp; Gegner <span class="ar">↗</span></span>`}
    return `<article class="ev rv"${T?` data-tur="${esc(u.tid)}" style="--i:${i%4};cursor:pointer"`:` style="--i:${i%4}${u.tag==='amber'?';opacity:.75':''}"`}><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px"><div class="dt">${dt.getDate()}<span class="mono" style="display:block;margin-top:6px">${lbl}</span></div><span class="tag ${cls}">${days<=0?'heute':'in '+days+' T.'}</span></div>
      <h4>${esc(u.o)}</h4><span class="small muted">${u.what===u.o?'':u.what+'<br>'}${esc(u.where)}</span>${tinfo}</article>`}).join('');
  $$('[data-tur]').forEach(el=>el.onclick=()=>openTur(el.dataset.tur));
})();

/* ---------- training ---------- */
let dSel='solo';
function renderDrills(){
  const g=DR[dSel];$('#dIntro').innerHTML=g.intro;
  $('#dgrid').innerHTML=g.items.map((it,i)=>`<article class="card drill rv" style="--i:${i%3}"><div class="pills"><span class="tag blue">${esc(it.f)}</span><span class="tag">${it.d}</span><span class="tag">${it.lv}</span></div><h3>${esc(it.t)}</h3><ol>${it.s.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><a class="vlink" href="${yt(it.q)}" target="_blank" rel="noopener"><i></i>Videos auf YouTube</a></article>`).join('');
  observe($$('#dgrid .rv'));
}
$$('#dSeg button').forEach(b=>b.onclick=()=>{$$('#dSeg button').forEach(x=>x.classList.remove('on'));b.classList.add('on');dSel=b.dataset.d;renderDrills()});
(function(){const days=['Mo','Di','Mi','Do','Fr','Sa','So'];const w=store.get('week',{});
  $('#week').innerHTML=days.map(d=>`<div class="d"><span class="mono">${d}</span><textarea data-d="${d}" placeholder="z. B. 18:00 Rankhof">${esc(w[d]!==undefined?w[d]:(d==='Do'?'Hallentraining (ab 19.11.)':''))}</textarea></div>`).join('');
  $$('#week textarea').forEach(t=>t.oninput=()=>{const w=store.get('week',{});w[t.dataset.d]=t.value;store.set('week',w)});})();

/* ---------- taktik ---------- */
$$('#tSeg button').forEach(b=>b.onclick=()=>{$$('#tSeg button').forEach(x=>x.classList.remove('on'));b.classList.add('on');const c=$('#tcontent');c.style.opacity=0;setTimeout(()=>{c.innerHTML=TAK[b.dataset.t];c.style.opacity=1},200)});
$('#tcontent').innerHTML=TAK.out;$('#tcontent').style.transition='opacity .3s';

/* ---------- team ---------- */
const Q=['90 Minuten. Nicht 70.','Der nächste Pass ist wichtiger als der letzte Fehler.','Wer da ist, spielt. Wer spielt, gewinnt.','Führen ist gut. Führung halten ist besser.','Einer macht einen Fehler, zwei helfen.','Wir haben den Leader geärgert. Wir können jeden ärgern.'];
let qi=0;$('#quote').textContent=Q[0];$('#nextQuote').onclick=()=>{qi=(qi+1)%Q.length;$('#quote').textContent=Q[qi]};
const mqTxt=['One Team','One Timau','90 Minuten','Basel','Rankhof','Seit 1965'];
$('#mq').innerHTML=[...mqTxt,...mqTxt,...mqTxt,...mqTxt].map(t=>`<span>${t}</span>`).join('');

/* ---------- animations ---------- */
// split headline words
$$('[data-words]').forEach(h=>{let i=0;const out=[];
  h.childNodes.forEach(n=>{if(n.nodeType===3){n.textContent.split(/(\s+)/).forEach(w=>{if(!w.trim()){out.push(w);return}out.push(`<span class="w"><span style="--i:${i++}">${esc(w)}</span></span>`)})}
    else out.push(`<span class="w"><span style="--i:${i++}">${n.outerHTML}</span></span>`)});
  h.innerHTML=out.join('')});
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el){const to=+el.dataset.count;if(el._done)return;el._done=1;if(reduce){el.textContent=to;return}
  const t0=performance.now(),d=1400;const step=t=>{const p=Math.min(1,(t-t0)/d),e=1-Math.pow(1-p,4);el.textContent=Math.round(to*e).toLocaleString('de-CH');if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)}
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in-view');e.target.querySelectorAll('[data-count]').forEach(countUp);if(e.target.dataset.count)countUp(e.target);io.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
function observe(els){els.forEach(el=>io.observe(el))}
observe($$('.rv,.rv-clip,[data-words],.facts,[data-count]'));

// nav state, progress, parallax
const nav=$('#nav'),prog=$('#progress'),heroBg=$('#heroBg'),pars=$$('[data-par]');let lastY=0,ticking=false;
function onScroll(){
  const y=scrollY,h=document.documentElement.scrollHeight-innerHeight;
  prog.style.transform=`scaleX(${h>0?y/h:0})`;
  nav.classList.toggle('solid',y>40);
  nav.classList.toggle('hide',y>lastY&&y>500&&!document.body.classList.contains('menu-open'));lastY=y;
  if(!reduce){
    if(y<innerHeight*1.2)heroBg.style.translate=`0 ${y*.35}px`;
    pars.forEach(el=>{const r=el.parentElement.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;const c=(r.top+r.height/2-innerHeight/2);el.style.translate=`0 ${-c*(+el.dataset.par)}px`});
  }
  ticking=false;
}
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(onScroll);ticking=true}},{passive:true});
addEventListener('resize',onScroll);
// active nav link
const secIO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)$$('#navlinks a').forEach(a=>a.classList.toggle('on',a.dataset.k===e.target.id))}),{rootMargin:'-45% 0px -50% 0px'});
NAV.forEach(([k])=>{const s=document.getElementById(k);if(s)secIO.observe(s)});

/* ---------- init ---------- */
mSel=M.length?M[M.length-1].id:0;renderMatches();renderDetail(false);renderKader('all');renderLineup();renderDrills();onScroll();
}
boot();

/* ===================================================================
   UX & Animation-Prinzipien (siehe app.css)
   =================================================================== */
(function(){
  const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PRESS='button,.btn,.nextchip,.tabbar a,.mcard,.pc';
  // 1 + 5: Eindrücken und nachfedern
  document.addEventListener('pointerup',e=>{const el=e.target.closest(PRESS);if(!el||RM||el.matches('.mcard,.pc'))return;
    el.classList.remove('press-rel');void el.offsetWidth;el.classList.add('press-rel');setTimeout(()=>el.classList.remove('press-rel'),450)},{passive:true});
  // 10: Welle an der Klickstelle
  document.addEventListener('pointerdown',e=>{const el=e.target.closest('.seg button,.car-nav button,.btn,.tabbar a');if(!el||RM)return;
    const r=el.getBoundingClientRect(),s=Math.max(r.width,r.height)*2.2,w=document.createElement('span');
    w.className='ux-ripple';w.style.cssText=`width:${s}px;height:${s}px;left:${e.clientX-r.left-s/2}px;top:${e.clientY-r.top-s/2}px`;
    el.appendChild(w);setTimeout(()=>w.remove(),520)},{passive:true});
  // 2: Anlauf bei den Karussell-Pfeilen
  $$('.car-nav button').forEach(b=>b.addEventListener('pointerdown',()=>{if(RM)return;b.style.setProperty('--dir',b.dataset.d||1);
    b.classList.remove('wind');void b.offsetWidth;b.classList.add('wind')}));
  // 7: Spieldetail kommt im Bogen
  const md=$('#mdetail');if(md&&!RM)new MutationObserver(()=>{md.classList.remove('ux-arc');void md.offsetWidth;md.classList.add('ux-arc')}).observe(md,{childList:true});
  // 18 Postel: tolerante Links (#Spiele, #spiel, #tabelle ...) führen trotzdem zum richtigen Bereich
  const ALIAS={spiel:'spiele',match:'spiele',resultate:'spiele',tabelle:'spiele',termin:'termine',kalender:'termine',spieler:'kader',team:'team',aufstellungen:'aufstellung',lineup:'aufstellung',gegner:'gegner',trainings:'training'};
  function fixHash(){const h=decodeURIComponent(location.hash.slice(1)).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    if(!h||document.getElementById(location.hash.slice(1)))return;const id=document.getElementById(h)?h:ALIAS[h];
    const el=id&&document.getElementById(id);if(el){history.replaceState(null,'','#'+id);el.scrollIntoView({behavior:RM?'auto':'smooth'})}}
  addEventListener('hashchange',fixHash);fixHash();
  // 15 Hick + 19 Jakob + 20 Frequency of use: Tableiste unten (Handy)
  const I={spiele:'<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z"/><path d="M12 7l3.5 2.5-1.3 4h-4.4l-1.3-4z"/>',
    termine:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    aufstellung:'<rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M4 12h16"/><circle cx="12" cy="12" r="2.6"/>',
    kader:'<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><circle cx="17" cy="9.5" r="2.4"/><path d="M15.8 14.6c2.2.2 3.9 1.8 4.7 4.4"/>',
    mehr:'<circle cx="5.5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18.5" cy="12" r="1.3"/>'};
  const TABS=[['spiele','Spiele'],['termine','Termine'],['aufstellung','Aufstellung'],['kader','Kader'],['mehr','Mehr']].filter(([k])=>k==='mehr'||document.getElementById(k));
  const bar=document.createElement('nav');bar.className='tabbar';bar.setAttribute('aria-label','Schnellnavigation');
  bar.innerHTML=TABS.map(([k,l])=>`<a href="${k==='mehr'?'#':'#'+k}" data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>${l}</a>`).join('');
  document.body.appendChild(bar);
  bar.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;
    if(a.dataset.k==='mehr'){e.preventDefault();document.body.classList.toggle('menu-open')}else document.body.classList.remove('menu-open')});
  const tio=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting)bar.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.k===e.target.id))}),{rootMargin:'-45% 0px -50% 0px'});
  TABS.forEach(([k])=>{const s=document.getElementById(k);if(s)tio.observe(s)});
  // ganz oben (Hero) ausblenden, damit die Startseite frei bleibt
  const hero=$('#top');if(hero)new IntersectionObserver(([e])=>bar.classList.toggle('hide',e.intersectionRatio>.6),{threshold:[0,.6,1]}).observe(hero);
})();

/* ===================================================================
   Datenschutz: Namen auf Wunsch entfernen (Liste HIDE in data.js)
   =================================================================== */
function anonymize(){
  if(typeof HIDE==='undefined'||!HIDE.length)return;
  const pats=[];HIDE.forEach(n=>{const p=n.trim().split(/\s+/);const v=[p.join(' ')];if(p.length>1){v.push(p.slice(1).join(' ')+' '+p[0]);v.push(p[p.length-1]+' '+p.slice(0,-1).join(' '))}
    v.forEach(x=>pats.push(new RegExp(x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi')))});
  const fix=s=>pats.reduce((a,r)=>a.replace(r,'Spieler (anonym)'),s);
  const walk=o=>{if(Array.isArray(o)){for(let i=0;i<o.length;i++)typeof o[i]==='string'?o[i]=fix(o[i]):o[i]&&typeof o[i]==='object'&&walk(o[i])}
    else if(o&&typeof o==='object')for(const k in o)typeof o[k]==='string'?o[k]=fix(o[k]):o[k]&&typeof o[k]==='object'&&walk(o[k])};
  [SQUAD,M,typeof OPP!=='undefined'?OPP:null,LIVE,STAFF].forEach(x=>x&&walk(x));
  for(let i=SQUAD.length-1;i>=0;i--)if(SQUAD[i].n==='Spieler (anonym)')SQUAD.splice(i,1);
  if(LIVE&&LIVE.kader&&LIVE.kader.players)LIVE.kader.players=LIVE.kader.players.filter(p=>p.name!=='Spieler (anonym)');
}
/* Barrierefreiheit: klickbare Karten auch mit Tastatur (Tab + Enter/Leertaste) */
(function(){
  const SEL='.mcard,[data-tur],[data-opp]:not(button):not(a)';
  const mark=()=>document.querySelectorAll(SEL).forEach(el=>{if(!el.hasAttribute('tabindex')){el.tabIndex=0;el.setAttribute('role','button')}});
  mark();new MutationObserver(mark).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches(SEL)){e.preventDefault();e.target.click()}});
})();
