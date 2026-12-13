/* =========================================================
   AVOTI: tipi, formatēšana (APA 7 / ISO 690), pārbaude
   ========================================================= */
const FIELDS = {
  authors: { label: 'Autori', ph: 'Bērziņš, Jānis\nKalniņa, A.', area: true, help: 'Katrs autors savā rindā: <b>Uzvārds, Vārds</b> vai <b>Uzvārds, V.</b> Organizācijai raksti nosaukumu bez komata vai ar = sākumā, piem., <b>=Pasaules Veselības organizācija</b>.' },
  year: { label: 'Gads', ph: '2023' },
  title: { label: 'Nosaukums', ph: 'Raksta vai grāmatas nosaukums', wide: true },
  container: { label: 'Žurnāls', ph: 'Žurnāla nosaukums' },
  volume: { label: 'Sējums', ph: '12' },
  issue: { label: 'Numurs', ph: '3' },
  pages: { label: 'Lappuses', ph: '45–60' },
  edition: { label: 'Izdevums', ph: '2', help: 'Tikai skaitlis, ja nav 1. izdevums' },
  editors: { label: 'Redaktori', ph: 'Ozols, Pēteris', area: true, help: 'Katrs savā rindā: Uzvārds, Vārds' },
  place: { label: 'Izdošanas vieta', ph: 'Rīga' },
  publisher: { label: 'Izdevējs', ph: 'Zinātne' },
  isbn: { label: 'ISBN', ph: '978-9934-...' },
  doi: { label: 'DOI', ph: '10.1000/xyz123', help: 'Bez “https://doi.org/” — to pieliek pats' },
  url: { label: 'Saite (URL)', ph: 'https://' },
  accessed: { label: 'Skatīts (datums)', type: 'date' },
};
const TYPES = {
  article: { label: 'Žurnāla raksts', fields: ['authors', 'year', 'title', 'container', 'volume', 'issue', 'pages', 'doi', 'url'] },
  book: { label: 'Grāmata', fields: ['authors', 'year', 'title', 'edition', 'place', 'publisher', 'isbn', 'doi', 'url'] },
  chapter: { label: 'Nodaļa grāmatā / krājumā', fields: ['authors', 'year', 'title', 'editors', 'container', 'pages', 'place', 'publisher', 'doi', 'url'], labels: { container: 'Grāmatas / krājuma nosaukums' } },
  web: { label: 'Tīmekļa vietne / dokuments', fields: ['authors', 'year', 'title', 'container', 'url', 'accessed'], labels: { container: 'Vietne / organizācija' } },
  law: { label: 'Normatīvais akts', fields: ['title', 'year', 'container', 'url', 'accessed'], labels: { container: 'Publikācija (piem., Latvijas Vēstnesis, 123)', year: 'Pieņemšanas gads' } },
  thesis: { label: 'Disertācija / noslēguma darbs', fields: ['authors', 'year', 'title', 'edition', 'publisher', 'place', 'url'], labels: { edition: 'Darba veids (piem., Maģistra darbs)', publisher: 'Augstskola' } },
  other: { label: 'Cits', fields: ['authors', 'year', 'title', 'container', 'publisher', 'place', 'pages', 'doi', 'url', 'accessed'], labels: { container: 'Avots / izdevums' } },
};
function blankSource(o = {}) {
  return { id: uid(), type: 'article', authors: '', year: '', title: '', container: '', volume: '', issue: '', pages: '', edition: '', editors: '', place: '', publisher: '', isbn: '', doi: '', url: '', accessed: '', lang: 'foreign', notes: '', tags: '', verified: false, added: Date.now(), ...o };
}

const cleanDoi = d => String(d || '').trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').replace(/^doi:\s*/i, '');
const dash = p => String(p || '').trim().replace(/\s*[-‐‑–—]\s*/g, '–');
const endDot = s => { s = String(s || '').trim(); return !s ? '' : /[.!?]$/.test(s) ? s : s + '.'; };
function parseNames(str) {
  return String(str || '').split(/\n|;/).map(s => s.trim()).filter(Boolean).map(s => {
    if (s.startsWith('=')) return { org: s.slice(1).trim() };
    const i = s.indexOf(','); if (i < 0) return { org: s };
    return { family: s.slice(0, i).trim(), given: s.slice(i + 1).trim() };
  });
}
function initials(given) {
  return String(given || '').replace(/\.(?=\S)/g, '. ').split(/\s+/).filter(Boolean)
    .map(part => part.split('-').map(p => (/^\p{Lu}\.$/u.test(p) ? p : (p[0] ? p[0].toUpperCase() + '.' : ''))).join('-')).join(' ');
}
const lv = () => S.settings.refLang === 'lv';
const fam = n => n.org || n.family;

/* --- Gada sufiksi (2020a, 2020b), ja vienam autoram vairāki darbi vienā gadā --- */
let SUFFIX = {};
function computeSuffixes() {
  SUFFIX = {}; const groups = {};
  S.sources.forEach(s => { if (!s.year) return; const k = norm(parseNames(s.authors).map(fam).join('|') || s.title) + '#' + s.year; (groups[k] = groups[k] || []).push(s); });
  Object.values(groups).forEach(g => { if (g.length > 1) g.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'lv')).forEach((s, i) => SUFFIX[s.id] = String.fromCharCode(97 + i)); });
}
const yearLabel = s => s.year ? String(s.year).replace(/[a-z]$/, '') + (SUFFIX[s.id] || '') : (lv() ? 'b. g.' : 'n.d.');

/* --- Atsauce tekstā --- */
function citeNames(s, narrative) {
  const a = parseNames(s.authors);
  if (!a.length) { const t = (s.title || 'Bez nosaukuma').split(/\s+/).slice(0, 4).join(' '); return s.type === 'law' || s.type === 'book' || s.type === 'web' ? t : `„${t}”`; }
  const and = lv() ? 'un' : (narrative ? 'and' : '&');
  if (a.length === 1) return fam(a[0]);
  if (a.length === 2) return `${fam(a[0])} ${and} ${fam(a[1])}`;
  return `${fam(a[0])} ${lv() ? 'u. c.' : 'et al.'}`;
}
function inText(s, narrative = false) { return narrative ? `${citeNames(s, true)} (${yearLabel(s)})` : `(${citeNames(s)}, ${yearLabel(s)})`; }

/* --- APA 7 --- */
function apaAuthors(list) {
  const f = list.map(n => n.org ? n.org : `${n.family}, ${initials(n.given)}`);
  if (f.length === 1) return f[0];
  if (f.length <= 20) return f.slice(0, -1).join(', ') + ', & ' + f[f.length - 1];
  return f.slice(0, 19).join(', ') + ', … ' + f[f.length - 1];
}
function edNames(str) { return parseNames(str).map(n => n.org ? n.org : `${initials(n.given)} ${n.family}`); }
function joinAnd(arr) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(', ') + (arr.length > 2 ? ',' : '') + ' & ' + arr[arr.length - 1]; }
function fmtAccess(d) { if (!d) return ''; const x = new Date(d + 'T12:00'); return lv() ? `${pad(x.getDate())}.${pad(x.getMonth() + 1)}.${x.getFullYear()}.` : x.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
function link(s) { const d = cleanDoi(s.doi); return d ? ` https://doi.org/${esc(d)}` : s.url ? ` ${esc(s.url.trim())}` : ''; }

function apaRef(s) {
  const A = parseNames(s.authors), y = yearLabel(s), t = esc((s.title || '').trim().replace(/\.$/, ''));
  const cont = esc(s.container.trim()), pub = esc(s.publisher.trim()), L = lv();
  const it = x => `<i>${x}</i>`;
  const italicTitle = ['book', 'web', 'law', 'thesis', 'other'].includes(s.type);
  const ed = s.type === 'book' && s.edition && s.edition !== '1' ? ` (${esc(s.edition)}. ${L ? 'izd.' : 'ed.'})` : '';
  const tPart = t ? (italicTitle ? it(t) : t) + ed : '';
  const tDot = tPart ? (/[?!]$/.test(t) && !ed ? tPart : tPart + '.') : '';
  let r = A.length ? `${esc(endDot(apaAuthors(A)))} (${y}). ${tDot}` : `${tDot} (${y}).`;
  switch (s.type) {
    case 'article':
      r += ` ${cont ? it(cont) : ''}${s.volume ? `, ${it(esc(s.volume))}` : ''}${s.issue ? `(${esc(s.issue)})` : ''}${s.pages ? `, ${esc(dash(s.pages))}` : ''}${cont || s.volume ? '.' : ''}`; break;
    case 'book':
      r += pub ? ` ${endDotKeep(pub)}` : ''; break;
    case 'chapter': {
      const eds = edNames(s.editors);
      r += ` ${L ? 'No:' : 'In'} ${eds.length ? `${esc(joinAnd(eds))} (${L ? 'Red.' : eds.length > 1 ? 'Eds.' : 'Ed.'}), ` : ''}${it(cont)}${s.pages ? ` (${L ? esc(dash(s.pages)) + '. lpp.' : 'pp. ' + esc(dash(s.pages))})` : ''}.${pub ? ' ' + endDotKeep(pub) : ''}`; break;
    }
    case 'web':
      if (cont && !(A.length === 1 && A[0].org === s.container.trim())) r += ` ${endDotKeep(cont)}`;
      if (s.accessed) r += L ? ` Skatīts ${fmtAccess(s.accessed)}` : ` Retrieved ${fmtAccess(s.accessed)}, from`;
      break;
    case 'law':
      r += cont ? ` ${endDotKeep(cont)}` : '';
      if (s.accessed) r += L ? ` Skatīts ${fmtAccess(s.accessed)}` : ` Retrieved ${fmtAccess(s.accessed)}, from`;
      break;
    case 'thesis':
      r = r.replace(/\.$/, '') + ` [${esc(s.edition || (L ? 'Noslēguma darbs' : 'Thesis'))}${pub ? ', ' + pub : ''}].`; break;
    default:
      r += cont ? ` ${it(endDotKeep(cont))}` : ''; r += s.pages ? ` ${esc(dash(s.pages))}.` : ''; r += pub ? ` ${endDotKeep(pub)}` : '';
  }
  return r.replace(/\s+/g, ' ').replace(/\.\./g, '.') + link(s);
}
function endDotKeep(s) { return /[.!?]$/.test(s) ? s : s + '.'; }

/* --- ISO 690 (vienkāršots, izplatīts Latvijas augstskolās) --- */
function isoAuthors(list) {
  const f = list.map(n => n.org ? n.org.toUpperCase() : `${n.family.toUpperCase()}, ${n.given}`);
  if (f.length > 3) return f[0] + (lv() ? ' u. c.' : ' et al.');
  if (f.length === 1) return f[0];
  return f.slice(0, -1).join(', ') + (lv() ? ' un ' : ' and ') + f[f.length - 1];
}
function isoRef(s) {
  const A = parseNames(s.authors), L = lv(), y = esc(s.year || (L ? 'b. g.' : 'n.d.'));
  const t = esc((s.title || '').trim().replace(/\.$/, '')), cont = esc(s.container.trim()), pub = esc(s.publisher.trim()), pl = esc(s.place.trim());
  const auth = A.length ? endDotKeep(esc(isoAuthors(A))) + ' ' : '';
  const pubPart = [pl && pub ? `${pl}: ${pub}` : (pl || pub), y].filter(Boolean).join(', ');
  const d = cleanDoi(s.doi), avail = L ? 'Pieejams' : 'Available from', viewed = L ? 'skatīts' : 'viewed';
  const tail = (d ? ` DOI: ${esc(d)}.` : '') + (s.url && !d ? ` ${avail}: ${esc(s.url.trim())}` : '');
  let r;
  switch (s.type) {
    case 'article': {
      const parts = [y, s.volume && (L ? `${esc(s.volume)}. sēj.` : `vol. ${esc(s.volume)}`), s.issue && (L ? `${esc(s.issue)}. nr.` : `no. ${esc(s.issue)}`), s.pages && (L ? `${esc(dash(s.pages))}. lpp.` : `pp. ${esc(dash(s.pages))}`)].filter(Boolean);
      r = `${auth}${t}. <i>${cont}</i>, ${parts.join(', ')}.${tail}`; break;
    }
    case 'chapter': {
      const eds = parseNames(s.editors).map(n => n.org ? n.org.toUpperCase() : `${n.family.toUpperCase()}, ${n.given}`);
      r = `${auth}${t}. ${L ? 'No' : 'In'}: ${eds.length ? eds.join(', ') + ` (${L ? 'red.' : 'ed.'}). ` : ''}<i>${cont}</i>. ${pubPart}${s.pages ? `, ${esc(dash(s.pages))}. ${L ? 'lpp' : 'p'}.` : '.'}${tail}`; break;
    }
    case 'web':
      r = `${auth}<i>${t}</i> [${L ? 'tiešsaiste' : 'online'}]. ${cont ? cont + ', ' : ''}${y}${s.accessed ? ` [${viewed} ${esc(s.accessed)}]` : ''}.${s.url ? ` ${avail}: ${esc(s.url.trim())}` : ''}`; break;
    case 'law':
      r = `<i>${t}</i>. ${cont ? cont + ', ' : ''}${y}.${s.url ? ` ${avail}: ${esc(s.url.trim())}` : ''}${s.accessed ? ` [${viewed} ${esc(s.accessed)}]` : ''}`; break;
    case 'thesis':
      r = `${auth}<i>${t}</i>. ${s.edition ? esc(s.edition) + '. ' : ''}${pubPart}.${tail}`; break;
    default:
      r = `${auth}<i>${t}</i>.${s.edition && s.edition !== '1' ? ` ${esc(s.edition)}. ${L ? 'izd.' : 'ed.'}` : ''} ${pubPart}.${s.isbn ? ` ISBN ${esc(s.isbn)}.` : ''}${tail}`;
  }
  return r.replace(/<i><\/i>/g, '').replace(/\s+/g, ' ').replace(/\.\s*,/g, '.').replace(/\.\./g, '.').replace(/ \./g, '.').replace(/ ,/g, ',');
}
function formatRef(s) {
  const html = S.settings.style === 'iso' ? isoRef(s) : apaRef(s);
  const plain = html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  return { html, plain };
}
function sortKey(s) { const a = parseNames(s.authors); return norm(a.length ? fam(a[0]) : s.title) + ' ' + (s.year || ''); }
function sortedSources(list = S.sources) { return list.slice().sort((a, b) => sortKey(a).localeCompare(sortKey(b), 'lv')); }

/* --- Validācija --- */
function isbnValid(v) {
  const s = String(v).replace(/[-\s]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(s)) { let t = 0; for (let i = 0; i < 10; i++) t += (s[i] === 'X' ? 10 : +s[i]) * (10 - i); return t % 11 === 0; }
  if (/^\d{13}$/.test(s)) { let t = 0; for (let i = 0; i < 13; i++) t += +s[i] * (i % 2 ? 3 : 1); return t % 10 === 0; }
  return false;
}
function checkSource(s, dupMap) {
  const out = [], add = (l, m) => out.push({ l, m });
  const T = TYPES[s.type] || TYPES.other, names = parseNames(s.authors), cy = new Date().getFullYear();
  if (T.fields.includes('authors') && !names.length) add('warn', 'Nav autora. Ja autors ir organizācija, ieraksti to (piem., “=Veselības ministrija”).');
  names.forEach(n => {
    if (n.org) { if (/^\p{Lu}\p{Ll}+\s\p{Lu}\p{Ll}+$/u.test(n.org)) add('warn', `“${n.org}” izskatās pēc personas vārda bez komata — raksti “Uzvārds, Vārds”.`); }
    else {
      if (!n.given) add('err', `Autoram “${n.family}” trūkst vārda vai iniciāļa.`);
      if (n.family.length > 2 && n.family === n.family.toUpperCase() && S.settings.style === 'apa') add('info', `“${n.family}” rakstīts ar lielajiem burtiem — APA stilā raksta “Bērziņš”.`);
    }
  });
  if (!s.year) add(s.type === 'web' ? 'warn' : 'err', 'Nav norādīts gads.');
  else if (!/^\d{4}[a-z]?$/.test(String(s.year).trim())) add('err', 'Gadam jābūt 4 cipariem, piem., 2021.');
  else { const y = +String(s.year).slice(0, 4); if (y > cy) add('err', 'Gads ir nākotnē.'); else if (cy - y > (+S.settings.recentYears || 10)) add('info', `Avots ir vecāks par ${S.settings.recentYears} gadiem — der klasiskām teorijām, citur meklē jaunākus.`); }
  if (!s.title.trim()) add('err', 'Nav nosaukuma.');
  else if (s.title.length > 8 && s.title === s.title.toUpperCase()) add('warn', 'Nosaukums rakstīts tikai ar lielajiem burtiem.');
  const need = (f, l, m) => { if (T.fields.includes(f) && !String(s[f] || '').trim()) add(l, m); };
  if (s.type === 'article') { need('container', 'err', 'Nav žurnāla nosaukuma.'); need('volume', 'warn', 'Nav sējuma numura.'); need('pages', 'warn', 'Nav lappušu (piem., 45–60) vai raksta numura.'); if (!s.doi.trim()) add('info', 'Nav DOI. Ja rakstam ir DOI, pievieno to (vari meklēt doi.org vai Crossref).'); }
  if (s.type === 'book') need('publisher', 'warn', 'Nav izdevēja.');
  if (s.type === 'chapter') { need('container', 'err', 'Nav grāmatas nosaukuma.'); need('editors', 'info', 'Nav norādīti redaktori (ja tādi ir).'); need('pages', 'warn', 'Nav nodaļas lappušu.'); }
  if (s.type === 'web') { need('url', 'err', 'Nav saites.'); need('accessed', 'warn', 'Nav skatīšanās datuma.'); }
  if (s.type === 'law') need('url', 'warn', 'Pievieno saiti (piem., uz likumi.lv) un pārbaudi spēkā esošo redakciju.');
  if (s.type === 'thesis') need('publisher', 'warn', 'Nav augstskolas.');
  if (s.doi && !/^10\.\d{4,9}\/\S+$/.test(cleanDoi(s.doi))) add('err', 'DOI formāts nav pareizs (jābūt 10.xxxx/…).');
  if (s.url && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s.url.trim())) add('err', 'Saitei jāsākas ar http:// vai https://');
  if (s.isbn && !isbnValid(s.isbn)) add('err', 'ISBN kontrolsumma nesakrīt — pārbaudi ciparus.');
  if (s.accessed && s.accessed > dKey()) add('err', 'Skatīšanās datums ir nākotnē.');
  if (s.pages && /\d\s*-\s*\d/.test(s.pages)) add('info', 'Lappušu diapazonā lieto domuzīmi “–” (ģenerators to izlabo automātiski).');
  if (dupMap) { const k1 = 't:' + norm(s.title), k2 = 'd:' + cleanDoi(s.doi).toLowerCase(); const d = [...(dupMap[k1] || []), ...(s.doi ? dupMap[k2] || [] : [])].filter(x => x !== s.id); if (s.title && d.length) add('warn', 'Iespējams dublikāts — sarakstā ir avots ar tādu pašu nosaukumu vai DOI.'); }
  if (!s.verified) add('info', 'Nav atzīmēts kā “Pārbaudīts oriģinālā”.');
  return out;
}
function dupMapOf() { const m = {}; S.sources.forEach(s => { if (s.title) (m['t:' + norm(s.title)] = m['t:' + norm(s.title)] || []).push(s.id); if (s.doi) { const k = 'd:' + cleanDoi(s.doi).toLowerCase(); (m[k] = m[k] || []).push(s.id); } }); Object.keys(m).forEach(k => { m[k] = [...new Set(m[k])]; }); return m; }
const LVL = { err: ['Kļūda', 'err'], warn: ['Brīdinājums', 'warn'], info: ['Ieteikums', 'info'] };

/* =========================================================
   LAPA: Avotu bibliotēka
   ========================================================= */
PAGES.avoti = {
  render() {
    computeSuffixes();
    const dm = dupMapOf();
    let list = S.sources.slice();
    const q = norm(S.srcQuery);
    if (q) list = list.filter(s => norm([s.authors, s.title, s.container, s.notes, s.tags, s.year].join(' ')).includes(q));
    if (S.srcFilter) list = list.filter(s => s.type === S.srcFilter);
    list = S.srcSort === 'year' ? list.sort((a, b) => (b.year || '').localeCompare(a.year || '')) : S.srcSort === 'added' ? list.sort((a, b) => b.added - a.added) : sortedSources(list);
    return `
    <div class="page-head"><div><h1>Avotu bibliotēka</h1><p>${S.sources.length} avoti · stils: <b>${S.settings.style === 'iso' ? 'ISO 690' : 'APA 7'}</b> (${lv() ? 'latviski' : 'angliski'})</p></div>
      <div class="head-actions"><button class="btn" data-act="doiImport">${ico('download')} Ielādēt pēc DOI / ISBN</button><button class="btn" data-act="copyAllRefs">${ico('copy')} Kopēt sarakstu</button><button class="btn primary" data-act="srcNew">${ico('plus')} Jauns avots</button></div></div>
    ${hint('avoti', 'Kā strādā avotu ģenerators', `<ol>
      <li><b>Jauns avots</b> → izvēlies tipu (raksts, grāmata, vietne, likums…) un aizpildi laukus. Priekšskatījums rādās uzreiz.</li>
      <li>Ja rakstam ir <b>DOI</b> (vai grāmatai ISBN), izmanto <b>Ielādēt pēc DOI / ISBN</b> — dati tiks aizpildīti automātiski no Crossref / Open Library. <b>Vienmēr pārbaudi</b> tos pret oriģinālu: datubāzēs mēdz būt kļūdas.</li>
      <li>Pēc pārbaudes atzīmē <b>“Pārbaudīts oriģinālā”</b>. Avotu pārbaudes sadaļa rāda, kuri avoti vēl nav pārbaudīti.</li>
      <li><b>Kopēt</b> saglabā slīprakstu, tāpēc ielīmējot Word formatējums paliek.</li>
      <li>Stilu (APA 7 vai ISO 690) un valodu maini zemāk. Augstskolu prasības atšķiras — <b>salīdzini ar savām metodiskajām vadlīnijām</b>.</li></ol>`)}
    <div class="card" style="margin-bottom:14px"><div class="row">
      <div style="flex:1;min-width:200px;position:relative"><input id="src-q" placeholder="Meklēt pēc autora, nosaukuma, piezīmēm…" value="${esc(S.srcQuery)}"></div>
      <select data-bind="srcFilter" data-rerender="1" style="width:auto"><option value="">Visi tipi</option>${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${S.srcFilter === k ? 'selected' : ''}>${t.label}</option>`).join('')}</select>
      <select data-bind="srcSort" data-rerender="1" style="width:auto"><option value="alpha" ${S.srcSort === 'alpha' ? 'selected' : ''}>Pēc alfabēta</option><option value="year" ${S.srcSort === 'year' ? 'selected' : ''}>Jaunākie vispirms</option><option value="added" ${S.srcSort === 'added' ? 'selected' : ''}>Pēdējie pievienotie</option></select>
      <div class="seg">${[['apa', 'APA 7'], ['iso', 'ISO 690']].map(([k, l]) => `<button class="${S.settings.style === k ? 'on' : ''}" data-act="setStyle" data-k="${k}">${l}</button>`).join('')}</div>
      <div class="seg">${[['lv', 'LV'], ['en', 'EN']].map(([k, l]) => `<button class="${S.settings.refLang === k ? 'on' : ''}" data-act="setRefLang" data-k="${k}" title="Saīsinājumi: ${k === 'lv' ? 'u. c., b. g., izd.' : 'et al., n.d., ed.'}">${l}</button>`).join('')}</div>
    </div></div>
    <div class="list">${list.length ? list.map(s => srcItem(s, dm)).join('') : empty(S.sources.length ? 'Nekas netika atrasts.' : 'Vēl nav avotu. Nospied <b>Jauns avots</b> vai <b>Ielādēt pēc DOI</b>.')}</div>`;
  },
  mount() {
    const q = $('#src-q'); if (!q) return;
    q.addEventListener('input', debounce(() => { S.srcQuery = q.value; save(); refresh(); const n = $('#src-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300));
  },
};
function srcItem(s, dm) {
  const iss = checkSource(s, dm), e = iss.filter(i => i.l === 'err').length, w = iss.filter(i => i.l === 'warn').length;
  const f = formatRef(s);
  return `<div class="item"><div class="body">
    <div class="ref">${f.html}</div>
    <div class="meta" style="margin-top:8px">
      <span class="chip acc">${TYPES[s.type]?.label || 'Cits'}</span>
      <span class="chip">${s.lang === 'lv' ? 'Latviešu' : 'Svešvalodā'}</span>
      ${s.verified ? '<span class="chip ok">✓ Pārbaudīts</span>' : '<span class="chip">Nav pārbaudīts</span>'}
      ${e ? `<span class="chip err">${e} kļūdas</span>` : ''}${w ? `<span class="chip warn">${w} brīdin.</span>` : ''}
      <span>Tekstā: <b>${esc(inText(s))}</b></span>
      ${s.tags ? `<span>#${esc(s.tags)}</span>` : ''}</div>
    ${s.notes ? `<details style="margin-top:6px"><summary class="small muted" style="cursor:pointer">Piezīmes / citāti</summary><p class="small" style="white-space:pre-wrap;margin-top:6px">${esc(s.notes)}</p></details>` : ''}
  </div><div class="acts">
    <button class="btn sm icon" data-act="copyRef" data-id="${s.id}" title="Kopēt bibliogrāfisko ierakstu">${ico('copy')}</button>
    <button class="btn sm" data-act="copyCite" data-id="${s.id}" title="Kopēt atsauci tekstā">( )</button>
    <button class="btn sm icon" data-act="srcEdit" data-id="${s.id}" title="Labot">${ico('pen')}</button>
    <button class="btn sm icon danger" data-act="srcDel" data-id="${s.id}" title="Dzēst">${ico('trash')}</button></div></div>`;
}

/* --- Avota forma --- */
let editing = null, editingNotice = '';
function srcForm(src, notice = '') {
  editing = { ...src }; editingNotice = notice;
  openModal({ title: S.sources.some(x => x.id === src.id) ? 'Labot avotu' : 'Jauns avots', body: srcFormBody(), foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="srcSave">${ico('save')} Saglabāt avotu</button>` });
  bindSrcForm();
}
function srcFormBody() {
  const s = editing, T = TYPES[s.type] || TYPES.other;
  return `${editingNotice ? warnBox(editingNotice) : ''}
  <div class="form-grid">
    <label class="f wide">Avota tips<select id="sf-type">${Object.entries(TYPES).map(([k, t]) => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${t.label}</option>`).join('')}</select></label>
    ${T.fields.map(f => { const F = FIELDS[f], label = (T.labels && T.labels[f]) || F.label;
      const input = F.area ? `<textarea data-sf="${f}" rows="3" placeholder="${esc(F.ph || '')}">${esc(s[f])}</textarea>` : `<input data-sf="${f}" type="${F.type || 'text'}" value="${esc(s[f])}" placeholder="${esc(F.ph || '')}">`;
      return `<label class="f ${F.area || F.wide ? 'wide' : ''}">${label}${input}${F.help ? `<span class="help">${F.help}</span>` : ''}</label>`; }).join('')}
    <label class="f">Valoda<select data-sf="lang"><option value="foreign" ${s.lang !== 'lv' ? 'selected' : ''}>Svešvalodā</option><option value="lv" ${s.lang === 'lv' ? 'selected' : ''}>Latviešu</option></select></label>
    <label class="f">Birka / nodaļa<input data-sf="tags" value="${esc(s.tags)}" placeholder="piem., teorija, 1. nodaļa"></label>
    <label class="f wide">Piezīmes, atziņas, citāti (ar lappusi!)<textarea data-sf="notes" rows="3" placeholder="“…” (45. lpp.)">${esc(s.notes)}</textarea></label>
    <label class="row nowrap wide" style="font-weight:600"><input type="checkbox" data-sf="verified" ${s.verified ? 'checked' : ''}> Pārbaudīts oriģinālā (autori, gads, nosaukums, lappuses sakrīt)</label>
  </div>
  <hr class="sep"><div class="small muted" style="font-weight:600;margin-bottom:6px">PRIEKŠSKATĪJUMS · ${S.settings.style === 'iso' ? 'ISO 690' : 'APA 7'}</div>
  <div class="card" style="box-shadow:none;background:var(--surface-2)"><div class="ref" id="sf-preview"></div><div class="small muted" style="margin-top:6px">Tekstā: <b id="sf-cite"></b></div></div>
  <div class="issues" id="sf-issues"></div>`;
}
let srcFormBound = false;
function srcFormUpd() {
  if (!editing || !$('#sf-preview')) return;
  computeSuffixes();
  $('#sf-preview').innerHTML = formatRef(editing).html; $('#sf-cite').textContent = inText(editing) + '  ·  ' + inText(editing, true);
  $('#sf-issues').innerHTML = checkSource(editing, null).map(i => `<div class="issue"><span class="chip ${LVL[i.l][1]}">${LVL[i.l][0]}</span><span>${esc(i.m)}</span></div>`).join('');
}
function bindSrcForm() {
  const body = $('#modal-body');
  if (!srcFormBound) {
    srcFormBound = true;
    const h = e => {
      if (e.target.id === 'sf-type' && e.type === 'change') { editing.type = e.target.value; const sc = body.scrollTop; body.innerHTML = srcFormBody(); body.scrollTop = sc; srcFormUpd(); return; }
      const f = e.target.dataset.sf; if (!f || !editing) return;
      editing[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; srcFormUpd();
    };
    body.addEventListener('input', h); body.addEventListener('change', h);
  }
  srcFormUpd();
}
/* --- DOI / ISBN ielāde --- */
function stripTags(s) { const d = document.createElement('div'); d.innerHTML = s || ''; return d.textContent.trim(); }
async function fetchDoi(doi) {
  const r = await fetch('https://api.crossref.org/works/' + encodeURIComponent(doi));
  if (!r.ok) throw new Error(r.status === 404 ? 'DOI nav atrasts Crossref datubāzē' : 'Crossref kļūda ' + r.status);
  const m = (await r.json()).message;
  const map = { 'journal-article': 'article', 'book': 'book', 'monograph': 'book', 'edited-book': 'book', 'reference-book': 'book', 'book-chapter': 'chapter', 'proceedings-article': 'article', 'dissertation': 'thesis', 'posted-content': 'other', 'report': 'other' };
  const names = a => (a || []).map(x => x.family ? `${x.family}, ${x.given || ''}`.trim() : (x.name ? '=' + x.name : '')).filter(Boolean).join('\n');
  const dp = (m.issued || m['published-print'] || m['published-online'] || {})['date-parts'];
  const type = map[m.type] || 'other';
  return blankSource({
    type, authors: names(m.author), editors: names(m.editor), year: dp && dp[0] && dp[0][0] ? String(dp[0][0]) : '',
    title: stripTags((m.title || [])[0]) + ((m.subtitle || [])[0] ? ': ' + stripTags(m.subtitle[0]) : ''),
    container: stripTags((m['container-title'] || [])[0] || ''), volume: m.volume || '', issue: m.issue || '', pages: dash(m.page || m['article-number'] || ''),
    publisher: type === 'article' ? '' : (m.publisher || ''), isbn: (m.ISBN || [])[0] || '', doi: m.DOI || doi, lang: m.language === 'lv' ? 'lv' : 'foreign',
  });
}
/* Meklēšana pēc nosaukuma vai ieraksta teksta (Crossref + OpenAlex) */
async function searchWorks(q) {
  const out = [], seen = new Set(), push = x => { const k = (x.doi || '').toLowerCase() || norm(x.title); if (!x.title || seen.has(k)) return; seen.add(k); out.push(x); };
  try {
    const r = await fetch(`https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(q.slice(0, 300))}&rows=6&select=DOI,title,author,issued,container-title,type,publisher`);
    if (r.ok) ((await r.json()).message?.items || []).forEach(m => push({ src: 'Crossref', doi: m.DOI, title: stripTags((m.title || [])[0] || ''), authors: (m.author || []).map(a => [a.given, a.family].filter(Boolean).join(' ') || a.name || '').filter(Boolean), year: String(((m.issued || {})['date-parts'] || [[]])[0][0] || ''), venue: stripTags((m['container-title'] || [])[0] || m.publisher || ''), type: m.type }));
  } catch (e) { }
  if (out.length < 3) try {
    const r = await fetch(`https://api.openalex.org/works?search=${encodeURIComponent(q.slice(0, 200))}&per_page=5`);
    if (r.ok) ((await r.json()).results || []).forEach(w => push({ src: 'OpenAlex', doi: (w.doi || '').replace(/^https?:\/\/doi\.org\//, ''), title: w.display_name || '', authors: (w.authorships || []).map(a => a.author?.display_name || '').filter(Boolean), year: String(w.publication_year || ''), venue: w.primary_location?.source?.display_name || '', type: w.type === 'book' ? 'book' : 'article' }));
  } catch (e) { }
  if (!out.length) { try { await fetch('https://api.crossref.org/works?rows=0'); } catch (e) { throw new Error('Nav savienojuma ar datubāzi — pārbaudi internetu'); } }
  return out.slice(0, 8);
}
async function fetchIsbn(isbn) {
  const k = 'ISBN:' + isbn.replace(/[-\s]/g, '');
  const r = await fetch(`https://openlibrary.org/api/books?bibkeys=${encodeURIComponent(k)}&format=json&jscmd=data`);
  if (!r.ok) throw new Error('Open Library kļūda ' + r.status);
  const d = (await r.json())[k]; if (!d) throw new Error('ISBN nav atrasts Open Library datubāzē');
  const toFam = n => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p.pop()}, ${p.join(' ')}` : '=' + n; };
  return blankSource({ type: 'book', authors: (d.authors || []).map(a => toFam(a.name)).join('\n'), year: ((d.publish_date || '').match(/\d{4}/) || [''])[0], title: d.title + (d.subtitle ? ': ' + d.subtitle : ''), publisher: (d.publishers || [])[0]?.name || '', place: (d.publish_places || [])[0]?.name || '', isbn });
}

/* =========================================================
   LAPA: Avotu pārbaude
   ========================================================= */
const CAP = 'A-ZĀČĒĢĪĶĻŅŠŪŽÄÖÜÉ';
function extractCitations() {
  // Tas pats atsauču atpazinējs, ko lieto darba analīze un CHEAKER (pirmais autors, “u.c.”, latviešu burti)
  const out = [];
  workTexts().forEach(ch => {
    const lines = String(ch.text || '').split('\n').map(t => ({ t, loc: '' }));
    ACAD.citations(lines).list.forEach(c => out.push({ fam: c.fam, names: c.names, year: c.year, chap: ch.title, ctx: c.ctx }));
  });
  return out;
}
/* Avotu imports no ieliktā darba avotu saraksta */
function parseRefEntry(body) {
  const b = String(body || '').replace(/\s+/g, ' ').trim();
  const s = blankSource({ type: 'other', notes: 'Importēts no darba avotu saraksta: ' + b });
  s.lang = /[āčēģīķļņšūž]/i.test(b) ? 'lv' : 'foreign';
  const url = (b.match(/https?:\/\/\S+[^\s.,;)]/) || [])[0]; if (url) s.url = url;
  const doi = (b.match(/10\.\d{4,9}\/[^\s,;]+[^\s.,;)]/) || [])[0]; if (doi) s.doi = doi;
  const toAuthors = seg => {
    seg = seg.replace(/\s*(&|un|and)\s+/g, ', ').replace(/\s+(u\.\s?c\.|et al\.?)\s*$/, '').trim().replace(/[.,]$/, m => m === '.' && /\p{Lu}\.$/u.test(seg) ? '.' : '');
    const out = [], re = /(\p{Lu}[\p{L}'’\-]+(?:\s\p{Lu}[\p{L}'’\-]+)?),\s*((?:\p{Lu}[\p{Ll}]*\.?\s?-?\s?){1,4})/gu; let m;
    while ((m = re.exec(seg))) out.push(`${m[1].charAt(0) + m[1].slice(1).toLowerCase().replace(/(^|[\s\-])(\p{L})/gu, (x, a, c) => a + c.toUpperCase())}, ${m[2].trim()}`);
    return out.length ? out.join('; ') : seg ? '=' + seg.replace(/[.,]+$/, '') : '';
  };
  let m = b.match(/^(.+?)\s*\(\s*(\d{4}[a-z]?|b\.\s?g\.|n\.\s?d\.)[^)]*\)\.?\s*(.*)$/);
  if (m) { s.authors = toAuthors(m[1]); s.year = m[2].replace(/\s/g, ''); const rest = m[3]; const k = rest.search(/[.?!]\s/); s.title = (k > 0 ? rest.slice(0, k) : rest).trim(); s.container = k > 0 ? rest.slice(k + 2).replace(/https?:\/\/\S+/, '').trim().replace(/[.,]$/, '') : ''; }
  else {
    const iso = b.match(/^((?:\p{Lu}[\p{L}'’\-]+(?:\s\p{Lu}[\p{L}'’\-]+)?,\s*(?:\p{Lu}[\p{Ll}]*\.\s?-?\s?){1,4}(?:,|;|\sun|\sand|&)?\s*)+)(.*)$/u);
    if (iso) { s.authors = toAuthors(iso[1]); const rest = iso[2]; const k = rest.search(/[.?!]\s/); s.title = (k > 0 ? rest.slice(0, k) : rest).trim(); s.container = k > 0 ? rest.slice(k + 2).trim() : ''; }
    else if ((m = b.match(/^((?:(?:van der |van |de |von )?\p{Lu}[\p{L}'’\-]+(?:\s\p{Lu}[\p{Ll}'’\-]{2,})?\s(?:\p{Lu}\.\s?-?\s?){1,3}(?:,\s*|\s(?:un|and|&)\s)?)+)(.*)$/u))) {
      // RSU/Vankūvera stils: “Adamo D. E., Scotland S. Nosaukums…”
      s.authors = m[1].split(/,\s*|\s(?:un|and|&)\s/).map(x => x.trim()).filter(Boolean).map(x => { const mm = x.match(/^(.+?)\s((?:\p{Lu}\.\s?-?\s?)+)$/u); return mm ? `${mm[1]}, ${mm[2].trim()}` : x; }).join('; ');
      const rest = m[2]; const k = rest.search(/[.?!]\s/); s.title = (k > 0 ? rest.slice(0, k) : rest).trim(); s.container = k > 0 ? rest.slice(k + 2).trim() : '';
    }
    else { const k = b.search(/[.?!]\s/); s.title = (k > 0 ? b.slice(0, k) : b).trim(); s.container = k > 0 ? b.slice(k + 2).trim() : ''; }
    const yb = b.replace(/\[(skatīts|cited|viewed|accessed|aplūkots)[^\]]*\]?/gi, ' ');
    s.year = /b\.\s?g\./i.test(yb) ? 'b.g.' : ((yb.match(/\b(1[89]\d{2}|20\d{2})[a-z]?\b/) || [])[0]) || '';
  }
  s.type = s.doi || /\b\d+\s?\(\d+\)|journal|žurnāl|vol\.|nr\./i.test(b) ? 'article' : /ISBN|izdevniecīb|publish|press\b|apgād|\b[\p{Lu}][\p{L}]+:\s\p{Lu}/u.test(b) ? 'book' : url ? 'web' : 'other';
  if (!TYPES[s.type]) s.type = 'other';
  s.imported = true;
  return s;
}
async function importRefsFromWork() {
  if (!WORK) return toast('Vispirms ieliec darba failu', 'err');
  if (!WORK.acad?.refList) await reanalyze();
  const list = WORK.acad?.refList || []; if (!list.length) return toast('Darbā netika atrasts avotu saraksts', 'err');
  const have = new Set(S.sources.map(s => norm((s.notes || '').replace(/^Importēts no darba avotu saraksta: /, '')).slice(0, 80)));
  let n = 0; list.forEach(r => { const k = norm(r.t.replace(/\s+/g, ' ').trim()).slice(0, 80); if (have.has(k)) return; S.sources.push(parseRefEntry(r.t)); have.add(k); n++; });
  save(); track('source_import', { n }); toast(n ? `Importēti ${n} avoti no darba saraksta — pārbaudi un papildini tos Avotu bibliotēkā` : 'Visi darba avoti jau ir bibliotēkā'); refresh();
}
Object.assign(ACT_EXTRA, { importRefs() { importRefsFromWork(); } });
function citationReport() {
  computeSuffixes();
  const cites = extractCitations(), allText = norm(workTexts().map(c => c.text).join('\n'));
  const yNorm = y => norm(y).replace(/\s/g, '');
  const matches0 = (s, c) => { const a = parseNames(s.authors); const fams = a.length ? a.map(n => norm(fam(n).split(/\s+/).pop())) : [norm((s.title || '').split(/\s+/)[0])]; return (c.names || [c.fam]).some(n => fams.includes(norm(n))) && (yNorm(c.year) === yNorm(yearLabel(s)) || yNorm(c.year) === yNorm(s.year)); };
  const blobOf = s => ' ' + norm([s.authors, s.title, s.container, s.publisher, s.notes].join(' ')).replace(/[^\p{L}\d.]+/gu, ' ') + ' ';
  const matches = (s, c) => {
    if (matches0(s, c)) return true;
    const y = yNorm(c.year), sy = yNorm(String(s.year || '')); if (!sy || (y.slice(0, 4) !== sy.slice(0, 4) && !(y.startsWith('b') && sy.startsWith('b')))) return false;
    const bl = s._blob || (s._blob = blobOf(s)); return (c.names || [c.fam]).some(n => n.length >= 3 && bl.includes(' ' + norm(n) + ' '));
  };
  const notCited = S.sources.filter(s => {
    if (cites.some(c => matches(s, c))) return false;
    const a = parseNames(s.authors); const key = a.length ? norm(fam(a[0])) : norm((s.title || '').split(/\s+/).slice(0, 3).join(' '));
    if (!key) return true;
    const re = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^\\n]{0,80}?' + (s.year ? String(s.year).slice(0, 4) : ''), 'u');
    return !re.test(allText);
  });
  const og = {};
  cites.filter(c => !S.sources.some(s => matches(s, c))).forEach(c => { const k = norm(c.fam) + '#' + c.year; if (og[k]) { og[k].n++; if (!og[k].chaps.includes(c.chap)) og[k].chaps.push(c.chap); } else og[k] = { ...c, n: 1, chaps: [c.chap] }; });
  const orphan = Object.values(og);
  S.sources.forEach(s => delete s._blob);
  return { cites, notCited, orphan };
}
PAGES.parbaude = {
  mount() {
    const h = $('#rc-host'); if (!h || typeof REFCHECK === 'undefined') return;
    const from = WORK?.acad?.refList?.length && (!S.sources.length || (S.ui?.rcFrom || 'work') === 'work') ? 'work' : 'lib';
    const refs = from === 'work' ? WORK.acad.refList.map(r => ({ t: r.t })) : sortedSources().map(s => ({ t: formatRef(s).plain + (s.doi ? ' https://doi.org/' + cleanDoi(s.doi) : '') }));
    REFCHECK.mount(h, refs, { btnClass: 'btn primary' });
  },
  render() {
    const dm = dupMapOf(), cy = new Date().getFullYear(), set = S.settings;
    const all = S.sources.map(s => ({ s, iss: checkSource(s, dm) }));
    const errs = all.reduce((a, x) => a + x.iss.filter(i => i.l === 'err').length, 0), warns = all.reduce((a, x) => a + x.iss.filter(i => i.l === 'warn').length, 0);
    const n = S.sources.length, foreign = S.sources.filter(s => s.lang !== 'lv').length;
    const recent = S.sources.filter(s => s.year && cy - +String(s.year).slice(0, 4) <= +set.recentYears).length;
    const verified = S.sources.filter(s => s.verified).length;
    const pctF = n ? Math.round(foreign / n * 100) : 0, pctR = n ? Math.round(recent / n * 100) : 0;
    const rep = citationReport();
    const lvlF = S.chkLevel || 'err';
    const shown = all.filter(x => x.iss.some(i => lvlF === 'all' ? true : lvlF === 'warn' ? i.l !== 'info' : i.l === 'err'));
    const byType = Object.entries(TYPES).map(([k, t]) => [t.label, S.sources.filter(s => s.type === k).length]).filter(x => x[1]);
    return `
    <div class="page-head"><div><h1>Avotu pārbaude</h1><p>Automātiska kvalitātes un atsauču pārbaude</p></div><div class="head-actions"><button class="btn" data-act="refresh">${ico('refresh')} Pārbaudīt vēlreiz</button></div></div>
    ${warnBox('Automātiskā pārbaude atrod tipiskas kļūdas (trūkstoši lauki, formāti, dublikāti, necitēti avoti), bet <b>neaizstāj pārbaudi pret oriģinālo avotu un tavām metodiskajām vadlīnijām</b>. Atsauču meklēšana tekstā var kļūdīties, ja atsauces rakstītas neparasti.')}
    ${hint('parbaude', 'Ko nozīmē rādītāji', `<ul><li><b>Kļūda</b> — ieraksts, visticamāk, nav pareizs (trūkst gada, nosaukuma, nepareizs DOI).</li><li><b>Brīdinājums</b> — bieži prasīts lauks nav aizpildīts.</li><li><b>Ieteikums</b> — vērts pārbaudīt (vecs avots, nav DOI, nav atzīmēts kā pārbaudīts).</li>
      <li><b>Atsauces tekstā ↔ saraksts</b> salīdzina tavu pēdējo darba versiju (sadaļa Mans darbs) ar avotu bibliotēku: vai katrs avots ir citēts un vai katrai atsaucei ir avots.</li><li>Prasību sliekšņus (min. avotu skaits, % svešvalodā, “jaunie” gadi) maini sadaļā Iestatījumi.</li></ul>`)}
    <div class="grid cols-4" style="margin-bottom:16px">
      ${miniStat('Avoti kopā', `${n}`, `/ ${set.minSources}`, n >= set.minSources)}
      ${miniStat('Svešvalodā', `${pctF}%`, `min. ${set.foreignMin}%`, pctF >= set.foreignMin)}
      ${miniStat(`Pēdējie ${set.recentYears} gadi`, `${pctR}%`, `${recent} avoti`, pctR >= 50)}
      ${miniStat('Pārbaudīti oriģinālā', `${verified}`, `/ ${n}`, n > 0 && verified === n)}
    </div>
    <div class="grid cols-2">
      <section class="card">
        <div class="card-head"><h2>${ico('shield')} Problēmas ierakstos</h2><span class="row"><span class="chip err">${errs}</span><span class="chip warn">${warns}</span></span></div>
        <div class="seg" style="margin-bottom:12px">${[['err', 'Kļūdas'], ['warn', '+ Brīdinājumi'], ['all', 'Viss']].map(([k, l]) => `<button class="${lvlF === k ? 'on' : ''}" data-act="chkLevel" data-k="${k}">${l}</button>`).join('')}</div>
        <div class="list">${shown.length ? shown.map(({ s, iss }) => `<div class="item"><div class="body"><div class="title">${esc(citeNames(s))}, ${esc(s.year || '?')} — ${esc((s.title || 'bez nosaukuma').slice(0, 80))}</div>
          <div class="issues">${iss.filter(i => lvlF === 'all' || (lvlF === 'warn' ? i.l !== 'info' : i.l === 'err')).map(i => `<div class="issue"><span class="chip ${LVL[i.l][1]}">${LVL[i.l][0]}</span><span>${esc(i.m)}</span></div>`).join('')}</div></div>
          <div class="acts"><button class="btn sm" data-act="srcEdit" data-id="${s.id}">Labot</button></div></div>`).join('') : empty(n ? '✓ Šajā līmenī problēmu nav.' : 'Pievieno avotus Avotu bibliotēkā.')}</div>
      </section>
      ${workRefsCard()}
      ${(WORK?.acad?.refList?.length || S.sources.length) ? `<section class="card"><div class="card-head"><h2>${ico('search')} Vai avoti eksistē</h2></div>
        <p class="help" style="margin-bottom:8px">Katru avotu meklē atvērtajās datubāzēs Crossref un OpenAlex: vai tāds raksts ir, vai autors un gads sakrīt, vai DOI ir īsts. Grāmatas, likumi un latviešu izdevumi datubāzēs bieži nav — tas nav kļūda.</p>
        ${WORK?.acad?.refList?.length && S.sources.length ? `<div class="seg" style="margin-bottom:10px">${[['work', 'Darba avotu saraksts'], ['lib', 'Avotu bibliotēka']].map(([k, l]) => `<button class="${(S.ui?.rcFrom || 'work') === k ? 'on' : ''}" data-act="rcFrom" data-k="${k}">${l}</button>`).join('')}</div>` : ''}
        <div id="rc-host"></div></section>` : ''}
      ${n ? `<section class="card">
        <div class="card-head"><h2>${ico('link')} Atsauces tekstā ↔ avotu bibliotēka</h2><span class="muted small">${rep.cites.length} atsauces tekstā</span></div>
        ${!WORK ? `<div class="empty" style="margin-bottom:10px">Lai salīdzinātu avotu bibliotēku ar atsaucēm tavā darbā, <a href="#darbs" data-go="darbs">ieliec darba failu sadaļā Mans darbs</a>.</div>` : `<p class="muted small" style="margin-bottom:8px">Salīdzināts ar: <b>${esc(lastVersion()?.name || 'darbs')}</b> (${fmtDT(lastVersion()?.at)})</p>`}
        <h3 style="font-size:14px;margin:4px 0 8px">Avoti, kas netika atrasti tekstā <span class="chip ${rep.notCited.length ? 'warn' : 'ok'}">${rep.notCited.length}</span></h3>
        <div class="list">${rep.notCited.length ? rep.notCited.map(s => `<div class="item"><div class="body"><div class="title">${esc(inText(s))}</div><div class="meta">${esc((s.title || '').slice(0, 90))}</div></div></div>`).join('') : empty('Visi saraksta avoti ir atrasti tekstā.')}</div>
        <h3 style="font-size:14px;margin:16px 0 8px">Atsauces tekstā bez avota sarakstā <span class="chip ${rep.orphan.length ? 'err' : 'ok'}">${rep.orphan.length}</span></h3>
        <div class="list">${rep.orphan.length ? rep.orphan.map(c => `<div class="item"><div class="body"><div class="title">${esc((c.names || [c.fam]).slice(0, 3).join(', '))}, ${esc(c.year)} ${c.n > 1 ? `<span class="chip">${c.n}× tekstā</span>` : ''}</div><div class="meta">${c.chaps.map(ch => `<span class="chip">${esc(ch)}</span>`).join('')}<span>${esc(c.ctx.replace(/\s+/g, ' '))}</span></div></div></div>`).join('') : empty('Katrai atrastajai atsaucei ir avots.')}</div>
      </section>` : ''}
      <section class="card">
        <div class="card-head"><h2>${ico('book')} Sadalījums pēc tipa</h2></div>
        ${byType.length ? `<div class="table-wrap"><table><thead><tr><th>Tips</th><th>Skaits</th><th>%</th></tr></thead><tbody>${byType.map(([l, c]) => `<tr><td>${l}</td><td>${c}</td><td>${Math.round(c / n * 100)}%</td></tr>`).join('')}</tbody></table></div>` : empty('Nav datu.')}
      </section>
      <section class="card">
        <div class="card-head"><h2>${ico('target')} Sadalījums pēc gadiem</h2></div>
        ${n ? yearTable() : empty('Nav datu.')}
      </section>
    </div>`;
  },
};
function workRefsCard() {
  if (!WORK?.acad) return `<section class="card"><div class="card-head"><h2>${ico('link')} Atsauces tekstā ↔ darba avotu saraksts</h2></div><div class="empty">Lai pārbaudītu atsauces, <a href="#darbs" data-go="darbs">ieliec darba failu sadaļā Mans darbs</a>.</div></section>`;
  const a = WORK.acad, refs = a.refList?.length ?? a.refsCount, n = S.sources.length;
  return `<section class="card">
    <div class="card-head"><h2>${ico('link')} Atsauces tekstā ↔ darba avotu saraksts</h2><span class="muted small">${a.cites} atsauces · ${refs} avoti sarakstā</span></div>
    <p class="muted small" style="margin-bottom:8px">Salīdzināts tavs darbs <b>${esc(lastVersion()?.name || WORK.name || '')}</b> ar paša darba beigās esošo avotu sarakstu.</p>
    ${!n && refs ? `<div class="cloud-row" style="margin-bottom:12px">${ico('book')}<div><b>Avotu bibliotēka ir tukša</b><div class="small muted">Importē ${refs} avotus no darba saraksta — tad darbosies arī ierakstu pārbaude, valodu un gadu statistika.</div></div><button class="btn sm primary" data-act="importRefs">${ico('download')} Importēt avotus</button></div>` : ''}
    <h3 style="font-size:14px;margin:4px 0 8px">Atsauces tekstā bez avota sarakstā <span class="chip ${a.orphan.length ? 'err' : 'ok'}">${a.orphan.length}</span></h3>
    <div class="list">${a.orphan.length ? a.orphan.slice(0, 40).map(c => `<div class="item"><div class="body"><div class="title">${esc((c.names || [c.fam]).slice(0, 3).join(', '))}, ${esc(c.year)} ${c.n > 1 ? `<span class="chip">${c.n}× tekstā</span>` : ''}</div><div class="meta">${c.loc ? `<span class="chip">${esc(c.loc)}</span>` : ''}<span>${esc((c.ctx || '').replace(/\s+/g, ' '))}</span></div></div></div>`).join('') : empty('✓ Katrai atsaucei tekstā ir avots sarakstā.')}</div>
    <h3 style="font-size:14px;margin:16px 0 8px">Avoti sarakstā, kas nav citēti tekstā <span class="chip ${a.uncited.length ? 'warn' : 'ok'}">${a.uncited.length}</span></h3>
    <div class="list">${a.uncited.length ? a.uncited.slice(0, 40).map(r => `<div class="item"><div class="body"><div class="title" style="font-weight:500">${esc(r.t.slice(0, 160))}</div>${r.loc ? `<div class="meta"><span class="chip">${esc(r.loc)}</span></div>` : ''}</div></div>`).join('') : empty(a.authorYear ? '✓ Visi saraksta avoti ir citēti tekstā.' : 'Darbā izmantotas zemsvītras vai numurētas atsauces — šo pārbaudi neveic.')}</div>
  </section>`;
}
function miniStat(label, v, sub, ok) { return `<section class="card stat"><div class="label">${label}</div><div class="value">${v} <small>${sub}</small></div><span class="chip ${ok ? 'ok' : 'warn'}" style="align-self:flex-start">${ok ? 'Atbilst' : 'Vēl nav'}</span></section>`; }
function yearTable() {
  const g = {}; S.sources.forEach(s => { const y = +String(s.year || '').slice(0, 4); const k = y ? (y >= 2020 ? '2020+' : y >= 2015 ? '2015–2019' : y >= 2010 ? '2010–2014' : y >= 2000 ? '2000–2009' : 'līdz 1999') : 'Bez gada'; g[k] = (g[k] || 0) + 1; });
  const order = ['2020+', '2015–2019', '2010–2014', '2000–2009', 'līdz 1999', 'Bez gada'], mx = Math.max(...Object.values(g));
  return `<div class="stack">${order.filter(k => g[k]).map(k => `<div><div class="row small" style="justify-content:space-between"><span>${k}</span><b>${g[k]}</b></div><div class="progress"><i style="width:${g[k] / mx * 100}%"></i></div></div>`).join('')}</div>`;
}

/* =========================================================
   LAPA: Datu bāzes
   ========================================================= */
PAGES.datubazes = {
  render() {
    const withSearch = S.databases.filter(d => d.search);
    const cats = [...new Set(S.databases.map(d => d.cat || 'Cits'))];
    return `
    <div class="page-head"><div><h1>Datu bāzes</h1><p>Tavas meklēšanas vietas vienuviet · ${S.databases.length} saglabātas</p></div>
      <div class="head-actions"><button class="btn" data-act="dbReset">${ico('refresh')} Atjaunot noklusējumu</button><button class="btn primary" data-act="dbNew">${ico('plus')} Pievienot datu bāzi</button></div></div>
    ${hint('datubazes', 'Kā lietot datu bāzes', `<ul><li>Ieraksti meklējamo frāzi un izvēlies datu bāzi — tā atvērsies jaunā cilnē ar rezultātiem.</li>
      <li><b>Pievieno savas</b> (piem., savas augstskolas bibliotēkas katalogu) vai <b>dzēs</b> nevajadzīgās. Ja zini meklēšanas adresi, ieraksti to ar <b>{q}</b> meklējamā vārda vietā, piem., <code>https://scholar.google.com/scholar?q={q}</code>.</li>
      <li>Abonētās datu bāzes (EBSCO u. c.) parasti pieejamas tikai caur augstskolas pieslēgumu.</li>
      <li><b>Meklēšanas žurnāls</b> pieraksta, kur un ko meklēji — noder, rakstot metodoloģiju (“literatūra tika meklēta datubāzēs … ar atslēgvārdiem …”).</li></ul>`)}
    <div class="card" style="margin-bottom:16px">
      <div class="card-head"><h2>${ico('search')} Ātrā meklēšana</h2></div>
      <div class="row"><input id="db-q" placeholder='Piem., "outdoor education" AND children' style="flex:3;min-width:220px">
        <select id="db-sel" style="flex:1;min-width:160px">${withSearch.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
        <button class="btn primary" data-act="dbSearch">${ico('search')} Meklēt</button></div>
      <p class="help" style="margin-top:8px">Padoms: lieto pēdiņas precīzai frāzei, <b>AND</b> / <b>OR</b> vārdu kombinēšanai; meklē arī angliski — tā atradīsi vairāk recenzētu rakstu.</p>
    </div>
    ${cats.map(cat => `<h3 style="font-size:13px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);margin:18px 0 10px">${esc(cat)}</h3>
      <div class="grid cols-3">${S.databases.filter(d => (d.cat || 'Cits') === cat).map(d => `<section class="card stack" style="gap:8px">
        <div class="row nowrap"><b style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(d.name)}</b>${d.search ? '<span class="chip ok" title="Var meklēt tieši no paneļa">meklē</span>' : ''}</div>
        <p class="small muted" style="flex:1">${esc(d.note || '')}</p>
        <div class="row"><a class="btn sm primary" href="${esc(d.url)}" target="_blank" rel="noopener">${ico('ext')} Atvērt</a><span class="spacer"></span><button class="btn sm ghost icon" data-act="dbEdit" data-id="${d.id}" title="Labot">${ico('pen')}</button><button class="btn sm ghost icon danger" data-act="dbDel" data-id="${d.id}" title="Dzēst">${ico('trash')}</button></div>
      </section>`).join('')}</div>`).join('') || empty('Nav nevienas datu bāzes. Pievieno vai atjauno noklusējumu.')}
    <section class="card" style="margin-top:18px">
      <div class="card-head"><h2>${ico('list')} Meklēšanas žurnāls</h2><div class="row">${S.searchLog.length ? `<button class="btn sm" data-act="copyLog">${ico('copy')} Kopēt</button><button class="btn sm danger" data-act="clearLog">${ico('trash')} Notīrīt</button>` : ''}</div></div>
      ${S.searchLog.length ? `<div class="table-wrap"><table><thead><tr><th>Datums</th><th>Datu bāze</th><th>Meklētais</th></tr></thead><tbody>${S.searchLog.slice(0, 60).map(l => `<tr><td>${fmtDT(l.t)}</td><td>${esc(l.db)}</td><td>${esc(l.q)}</td></tr>`).join('')}</tbody></table></div>` : empty('Šeit parādīsies tavi meklējumi.')}
    </section>`;
  },
  mount() { const q = $('#db-q'); if (q) q.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.dbSearch(); }); },
};
function dbForm(d) {
  openModal({
    narrow: true, title: d ? 'Labot datu bāzi' : 'Jauna datu bāze',
    body: `<div class="form-grid" style="grid-template-columns:1fr">
      <label class="f">Nosaukums <input id="db-name" value="${esc(d?.name || '')}" placeholder="Piem., Augstskolas bibliotēkas katalogs"></label>
      <label class="f">Saite <input id="db-url" value="${esc(d?.url || '')}" placeholder="https://"></label>
      <label class="f">Meklēšanas adrese (nav obligāti)<input id="db-search" value="${esc(d?.search || '')}" placeholder="https://…?q={q}"><span class="help">Atver datu bāzē jebkuru meklējumu, nokopē adresi no pārlūka un meklēto vārdu aizstāj ar <b>{q}</b>.</span></label>
      <label class="f">Kategorija <input id="db-cat" value="${esc(d?.cat || '')}" placeholder="Piem., Nozares datu bāze" list="db-cats"><datalist id="db-cats">${[...new Set(S.databases.map(x => x.cat))].map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
      <label class="f">Piezīme <textarea id="db-note" rows="2" placeholder="Kam noder, kā pieslēgties">${esc(d?.note || '')}</textarea></label></div>`,
    foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="dbSave" data-id="${d?.id || ''}">${ico('save')} Saglabāt</button>`,
  });
}
