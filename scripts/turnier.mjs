// Holt am Turniertag die Live-Resultate von turnieragenda.ch und schreibt turnier.json.
// Läuft über GitHub Actions (.github/workflows/update.yml). Ausserhalb des Turniertags passiert nichts.
// Test mit lokaler Datei:  node scripts/turnier.mjs --file seite.html --force
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parseHTML } from 'linkedom';

// Aktive Turniere: tid muss zu TURNIERE in data.js passen
const TURNIERE = [
  { tid: 'reinach-26', d: '2026-12-12', url: 'https://www.turnieragenda.ch/event/schedule-live/41759' }
];

const args = process.argv.slice(2);
const force = args.includes('--force');
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(new Date());
const T = TURNIERE.find(t => force || t.d === today);
if (!T) { console.log('Heute kein Turnier.'); process.exit(0); }

const clean = s => (s || '').replace(/\s+/g, ' ').trim();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

let html;
if (fileArg) html = readFileSync(fileArg, 'utf8');
else {
  const r = await fetch(T.url, { headers: { 'User-Agent': UA, 'Accept-Language': 'de-CH,de;q=0.9', 'Cache-Control': 'no-cache' } });
  if (!r.ok) { console.error('turnieragenda: HTTP ' + r.status); process.exit(0); }
  html = await r.text();
}
const { document } = parseHTML(html);

// Jede Tabellenzeile mit Zeit + Spielnummer ist ein Spiel.
// Gruppenspiel: Zeit | Nr | Gr | Team 1 | Team 2 | Resultat
// Finalspiel:   Zeit | Nr | Team 1 | Team 2 | Resultat   (Runde steht in einer Zeile darüber)
const spiele = [];
let runde = '';
for (const tr of document.querySelectorAll('tr')) {
  const c = [...tr.querySelectorAll('td,th')].map(td => clean(td.textContent));
  const nonEmpty = c.filter(Boolean);
  if (nonEmpty.length === 1 && /halbfinal|final|rang|platz|viertel|achtel/i.test(nonEmpty[0])) { runde = nonEmpty[0]; continue; }
  if (!/^\d{1,2}[:.]\d\d$/.test(c[0] || '') || !/^\d+$/.test(c[1] || '')) continue;
  const isGroup = /^(Gruppe\s*)?[A-H]$/i.test(c[2] || '');
  const a = isGroup ? c[3] : c[2], b = isGroup ? c[4] : c[3];
  const resCell = c.slice(isGroup ? 5 : 4).find(x => /\d+\s*:\s*\d+/.test(x)) || '';
  const m = resCell.match(/(\d+)\s*:\s*(\d+)/);
  const g = { nr: +c[1], t: c[0].replace('.', ':'), a, b, sa: m ? +m[1] : null, sb: m ? +m[2] : null };
  if (isGroup) g.gr = c[2].replace(/^Gruppe\s*/i, '').toUpperCase(); else if (runde) g.runde = runde;
  spiele.push(g);
}

if (spiele.length < 6) { console.error('turnieragenda: zu wenige Spiele gefunden (' + spiele.length + ') – nichts geändert.'); process.exit(0); }

const data = { tid: T.tid, quelle: T.url, updated: new Date().toISOString(), spiele };
const strip = d => JSON.stringify({ ...d, updated: null });
const old = existsSync('turnier.json') ? JSON.parse(readFileSync('turnier.json', 'utf8')) : null;
if (old && strip(old) === strip(data)) { console.log('Turnier: keine Änderungen.'); process.exit(0); }
writeFileSync('turnier.json', JSON.stringify(data));
console.log(`turnier.json aktualisiert: ${spiele.length} Spiele, ${spiele.filter(s => s.sa !== null).length} mit Resultat.`);
