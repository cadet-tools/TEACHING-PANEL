/* =========================================================
   MEKLĒŠANA: viss panelis vienā logā (Ctrl+K)
   Meklē sadaļās, uzdevumos, avotos, prasībās, vadlīnijās,
   darba tekstā, rīkos. Meklējums tiek saglabāts adresē (?q=)
   un nosūtīts analītikai kā vietnes meklēšana.
   ========================================================= */
const PAGE_WORDS = {
  instalet: 'instalēt lietotne app telefons iphone android sākuma ekrāns dators pwa', darbi: 'mani darbi vairāki darbi projekti pārslēgt pievienot noņemt kursa darbs bakalaura maģistra', parskats: 'pārskats termiņš atskaite progress sērija sasniegumi motivācija temps', darbs: 'mans darbs ielikt word pdf pārbaude nodaļas versijas termini terminoloģija ai cheaker vadītāja piezīmes',
  uzdevumi: 'uzdevumi darāmie darbi termiņš prioritāte', fokuss: 'fokuss pomodoro taimeris mūzika radio pauze', riki: 'rīki grammarly tulkošana tilde deepl google translate hugo termini zotero ai chatgpt claude gemini saišu tīrītājs formatējums notepad humanize',
  avoti: 'avotu bibliotēka apa iso 690 doi isbn citēšana atsauce ģenerators', parbaude: 'avotu pārbaude kļūdas necitēti atsauces statistika', datubazes: 'datu bāzes google scholar pubmed eric ebsco meklēšanas žurnāls',
  struktura: 'struktūras paraugi nozare veidne word ievads mērķis uzdevumi hipotēze secinājumi anotācija', vadlinijas: 'vadlīniju izvilkums metodiskie norādījumi pdf nolikums prasības', prasibas: 'prasību saraksts pārbaudes saraksts iesniegšana',
  iestatijumi: 'iestatījumi konts google sinhronizācija krāsas tēma tumšais režīms profils augstskola ai atslēga kopija dati eksports', palidziba: 'palīdzība jautājumi īsinājumtaustiņi kā lietot', par: 'par rīku izstrādātājs licences', privatums: 'privātuma politika dati sīkdatnes analītika',
};

/* Rīka funkcijas — lai meklētājs atrod arī iestatījumus un pogas */
const FEATURES = [
  ['Word sānu panelis', 'WriteVibe Word iekšā: dzīvā analīze, atlasīšana Word, teksts uz/no Word', 'instalet', 'word office pievienojumprogramma add-in sānu panelis docx rediģēt'],
  ['Rakstīšanas darbnīca', 'AI melnraksts, stils, pārfrāzēšana, ievads, secinājumi, anotācija', 'darbs', 'rakstīt melnraksts pārfrāzēt uzlabot stils ievads secinājumi anotācija summary ai darbnīca'],
  ['Uzvedņu bibliotēka', 'Gatavas uzvednes ChatGPT, Claude, Gemini, Grok katram darba posmam', 'riki', 'uzvednes prompts prompti chatgpt claude gemini grok bibliotēka'],
  ['Piezīmes', 'Ātras piezīmes ar vēsturi (sinhronizējas ar Google)', 'parskats', 'piezīmes notes idejas vēsture melnraksts', 'openNotes'],
  ['Atļaujas', 'Paziņojumi, skaņa, krātuve, jaunas cilnes, Google, statistika — viss vienuviet', 'iestatijumi', 'atļaujas atļaut piekļuve permissions paziņojumi skaņa krātuve uznirstošie logi cilnes popup google statistika'],
  ['Paziņojumi', 'Atļaut un pārbaudīt paziņojumus (fokusa taimera beigas)', 'fokuss', 'paziņojumi paziņojums notifikācijas atgādinājums brīdinājums push zvans', 'notifPerm'],
  ['Skaņas signāls', 'Ieslēgt un pārbaudīt skaņu taimera beigās', 'fokuss', 'skaņa skaņas signāls zvans pīkstiens beep audio pārbaudīt skaņu', 'soundTest'],
  ['Fokusa taimeris (Pomodoro)', 'Sākt fokusa sesiju vai pauzi', 'fokuss', 'taimeris pomodoro fokuss pauze minūtes sesija koncentrēšanās'],
  ['Iesniegšanas termiņš', 'Iestatīt vai mainīt sava darba termiņu', 'parskats', 'termiņš datums iesniegšana atpakaļskaitīšana deadline laiks', 'setDeadline'],
  ['Vārdu mērķis un apjoms', 'Mērķa vārdu skaits, min. avotu skaits, svešvalodu %', 'iestatijumi', 'vārdu mērķis apjoms vārdi lappuses minimālais avotu skaits svešvalodā jaunie avoti'],
  ['Darba nosaukums un profils', 'Darba nosaukums, autors, vadītājs, augstskola', 'iestatijumi', 'nosaukums tēma autors vadītājs augstskola profils vārds'],
  ['Citēšanas stils', 'APA 7 vai ISO 690, avotu valoda', 'iestatijumi', 'citēšanas stils apa iso 690 atsauces formāts'],
  ['Tēma un krāsas', 'Gaišais/tumšais režīms, akcentu un fona krāsas', 'iestatijumi', 'krāsas tēma tumšais gaišais režīms dark mode dizains fons akcents stūri'],
  ['Google konts un sinhronizācija', 'Pieslēgšanās, sinhronizācija, izrakstīšanās', 'iestatijumi', 'google konts pieslēgties sinhronizācija drive mākonis izrakstīties login'],
  ['Telefons un QR kods', 'Atvērt WriteVibe telefonā ar QR kodu', 'iestatijumi', 'telefons qr kods mobilais ierīce pārnest', 'cloudQR'],
  ['Datu kopija', 'Lejupielādēt vai ielādēt pilnu datu kopiju', 'iestatijumi', 'kopija backup eksports imports lejupielādēt ielādēt dati rezerves'],
  ['AI pieslēgšana', 'Pieslēgt savu Gemini, ChatGPT vai Claude atslēgu', 'iestatijumi', 'ai mākslīgais intelekts gemini chatgpt openai claude atslēga api key'],
  ['Augstskolas īsceļi', 'Pieslēgt savu augstskolu (e-studijas, bibliotēka)', 'iestatijumi', 'skola augstskola universitāte e-studijas moodle bibliotēka īsceļi'],
  ['Nozares profils', 'Pedagoģija, medicīna, ekonomika u. c. darba struktūra', 'struktura', 'nozare profils pedagoģija sports medicīna ekonomika jurisprudence inženierzinātnes struktūra'],
  ['Word veidne', 'Lejupielādēt darba Word veidni ar virsrakstu stiliem', 'struktura', 'word veidne šablons template virsraksti docx'],
  ['Ielikt darbu', 'Augšupielādēt darba failu (Word, PDF, ODT…) pārbaudei', 'darbs', 'ielikt darbu augšupielādēt fails word pdf versija pārbaude', 'pickWork'],
  ['CHEAKER pārbaude', 'Pārbaudīt darbu CHEAKER (metadati, AI pazīmes)', 'darbs', 'cheaker plaģiāts ai pazīmes metadati pārbaude', 'toCheaker'],
  ['Termini un terminoloģija', 'Mani termini un nevēlamie varianti', 'darbs', 'termini terminoloģija jēdzieni definīcija prasme iemaņa'],
  ['Avotu imports no darba', 'Pārnest darba avotu sarakstu bibliotēkā', 'parbaude', 'imports importēt avotu saraksts bibliogrāfija literatūra', 'importRefs'],
  ['DOI / ISBN ielāde', 'Aizpildīt avotu automātiski pēc DOI vai ISBN', 'avoti', 'doi isbn crossref automātiski avots grāmata raksts', 'doiImport'],
  ['Vairāki darbi', 'Pievienot, pārslēgt vai noņemt darbus', 'darbi', 'vairāki darbi projekti pārslēgt jauns darbs kursa darbs', 'projNew'],
  ['Instalēt lietotni', 'Uzstādīt WriteVibe telefonā vai datorā', 'instalet', 'instalēt lietotne app sākuma ekrāns iphone android pwa'],
  ['Saišu tīrītājs', 'Noņemt utm_source=chatgpt.com u. c. no saitēm', 'riki', 'saites utm chatgpt tīrīt links url'],
  ['Formatējuma tīrītājs', 'Notīrīt formatējumu (Notepad metode)', 'riki', 'formatējums notepad tīrīt teksts ielīmēt markdown'],
];
const qNorm = s => norm(s).replace(/\s+/g, ' ');
function searchAll(q) {
  const n = qNorm(q); if (n.length < 2) return [];
  const words = n.split(' '), hit = t => { const x = qNorm(t); return words.every(w => x.includes(w)); };
  const snip = (t, max = 110) => { const x = String(t || ''), i = qNorm(x).indexOf(words[0]); const s = Math.max(0, i - 40); return (s ? '…' : '') + x.slice(s, s + max) + (s + max < x.length ? '…' : ''); };
  const out = [];
  NAV.flatMap(g => g.items).forEach(([id, label, ic]) => { if (hit(label + ' ' + (PAGE_WORDS[id] || ''))) out.push({ g: 'Sadaļas', ic, t: label, s: 'Atvērt sadaļu', go: id }); });
  PROJ.list.forEach(p => { if (hit(p.title)) out.push({ g: 'Mani darbi', ic: 'swap', t: p.title, s: p.id === PROJ.current ? 'Atvērtais darbs' : 'Atvērt šo darbu', go: 'darbi' }); });
  const FOCUS = { 'Word sānu panelis': '#word-guide', 'Citēšanas stils': 'Avotu stils', 'Vārdu mērķis un apjoms': 'Termiņš un mērķi', 'Darba nosaukums un profils': 'Darbs un profils', 'Tēma un krāsas': 'Krāsas un izskats', 'Google konts un sinhronizācija': '#perms', 'Datu kopija': 'Dati un kopijas', 'AI pieslēgšana': 'AI palīgs', 'Augstskolas īsceļi': 'Mana augstskola', 'Atļaujas': '#perms', 'Paziņojumi': '.notif-box', 'Skaņas signāls': '[data-act=soundTest]', 'Termini un terminoloģija': 'Mani termini', 'Fokusa taimeris (Pomodoro)': '#timer, .timer', 'Uzvedņu bibliotēka': '#prompt-lib', 'Rakstīšanas darbnīca': '#write-shop', 'CHEAKER pārbaude': 'CHEAKER', 'Avotu imports no darba': 'darba avotu saraksts', 'Saišu tīrītājs': 'saites', 'Formatējuma tīrītājs': 'formatējum', 'Word veidne': 'Word', 'Nozares profils': 'Darba uzbūve' };
  FEATURES.forEach(([t, s, go, kw, act]) => { if (hit(t + ' ' + s + ' ' + kw)) out.push({ g: 'Funkcijas', ic: 'settings', t, s, go, act: act || '', focus: FOCUS[t] }); });
  S.tasks.forEach(t => { if (hit(t.text)) out.push({ g: 'Uzdevumi', ic: 'check', t: t.text, s: t.done ? 'Paveikts' : 'Aktīvs', go: 'uzdevumi' }); });
  S.work.feedback.forEach(f => { if (hit(f.text)) out.push({ g: 'Vadītāja piezīmes', ic: 'pen', t: f.text, s: fmtDate(f.at), go: 'darbs' }); });
  S.sources.forEach(s => { const blob = [s.authors, s.title, s.container, s.year, s.notes, s.tags].join(' '); if (hit(blob)) out.push({ g: 'Avoti', ic: 'book', t: (parseNames(s.authors)[0] ? fam(parseNames(s.authors)[0]) + ', ' : '') + (s.year || '') + ' — ' + (s.title || ''), s: s.notes && hit(s.notes) ? snip(s.notes) : TYPES[s.type]?.label, go: 'avoti', act: 'srcEdit', id: s.id }); });
  S.checklist.forEach(c => { if (hit(c.text)) out.push({ g: 'Prasības', ic: 'list', t: c.text, s: c.docName ? `${c.docName} · ${unitLabel(c.kind, c.page)}` : c.cat, go: 'prasibas' }); });
  (S.terms || []).forEach(t => { if (hit(t.term + ' ' + (t.variants || []).join(' '))) out.push({ g: 'Termini', ic: 'book', t: t.term, s: (t.variants || []).length ? 'Nevēlami: ' + t.variants.join(', ') : 'Mans termins', go: 'darbs' }); });
  if (S.scratch && hit(S.scratch)) out.push({ g: 'Piezīmes', ic: 'pen', t: 'Ideju piezīmes', s: snip(S.scratch), act: 'openNotes' });
  let gc = 0; S.guidelines.forEach(g => { const d = DOCS.get(g.id); if (!d) return; d.pages.forEach((pg, i) => { if (gc < 12 && hit(pg)) { gc++; out.push({ g: 'Vadlīnijas', ic: 'file', t: snip(pg), s: `${d.name} · ${unitLabel(d.kind, i + 1)}`, act: 'openDoc', id: d.id, page: i + 1, q }); } }); });
  if (WORK?.units) { let wc = 0; WORK.units.forEach(u => (u.text || '').split('\n').forEach(line => { if (wc < 12 && line.length > 20 && hit(line)) { wc++; out.push({ g: 'Mans darbs', ic: 'pen', t: snip(line), s: u.label + (WORD_MODE ? ' · atlasīt Word' : ' · atvērt darbā'), act: 'openWork', loc: u.label, quote: line.slice(0, 120) }); } })); }
  TOOLS.concat(S.toolsCustom || []).forEach(t => { if (hit(t.name + ' ' + t.desc + ' ' + (t.feats || []).join(' ') + ' ' + t.cat)) out.push({ g: 'Rīki', ic: 'sparkle', t: t.name, s: t.desc, go: 'riki', url: t.url }); });
  PROFILES.forEach(p => { if (hit(p.name + ' ' + p.parts.map(x => x[0]).join(' ') + ' ' + p.methods.join(' '))) out.push({ g: 'Struktūras paraugi', ic: 'target', t: p.name, s: p.parts.map(x => x[0]).join(' · ').slice(0, 110), go: 'struktura', view: p.id }); });
  S.databases.forEach(d => { if (hit(d.name + ' ' + (d.note || '') + ' ' + (d.cat || ''))) out.push({ g: 'Datu bāzes', ic: 'database', t: d.name, s: d.note, go: 'datubazes' }); });
  return out;
}
let searchSel = 0, searchList = [], searchTimer = null;
function openSearch(q = '') {
  openModal({ title: `${ico('search')} Meklēt WriteVibe`, body: `<input id="s-q" class="search-input" placeholder="Meklē uzdevumos, avotos, prasībās, vadlīnijās, darbā, rīkos…" value="${esc(q)}" autocomplete="off"><div id="s-res" class="search-res"></div><p class="help" style="margin-top:10px"><kbd>↑</kbd> <kbd>↓</kbd> izvēlēties · <kbd>Enter</kbd> atvērt · <kbd>Esc</kbd> aizvērt · <kbd>Ctrl</kbd>+<kbd>K</kbd> jebkurā vietā</p>` });
  const inp = $('#s-q'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length);
  inp.addEventListener('input', () => { drawSearch(inp.value); clearTimeout(searchTimer); searchTimer = setTimeout(() => logSearch(inp.value), 1200); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); searchSel = Math.max(0, Math.min(searchList.length - 1, searchSel + (e.key === 'ArrowDown' ? 1 : -1))); markSel(); }
    if (e.key === 'Enter' && searchList[searchSel]) { e.preventDefault(); logSearch(inp.value, true); pickSearch(searchSel); }
  });
  drawSearch(q);
}
function drawSearch(q) {
  searchList = searchAll(q); searchSel = 0;
  const box = $('#s-res'); if (!box) return;
  if (qNorm(q).length < 2) { box.innerHTML = `<div class="search-empty">Ieraksti vismaz 2 burtus. Piemēri: <button class="btn sm ghost" data-act="searchTry" data-q="apa">apa</button><button class="btn sm ghost" data-act="searchTry" data-q="rindstarpa">rindstarpa</button><button class="btn sm ghost" data-act="searchTry" data-q="tulkošana">tulkošana</button><button class="btn sm ghost" data-act="searchTry" data-q="krāsas">krāsas</button></div>`; return; }
  if (!searchList.length) { box.innerHTML = `<div class="search-empty">Nekas netika atrasts vārdam “${esc(q)}”.</div>`; return; }
  let html = '', last = '';
  searchList.slice(0, 60).forEach((r, i) => { if (r.g !== last) { html += `<div class="search-g">${esc(r.g)}</div>`; last = r.g; } html += `<button class="search-item" data-act="searchPick" data-i="${i}">${ico(r.ic)}<span><b>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ''}</span></button>`; });
  box.innerHTML = html + (searchList.length > 60 ? `<div class="search-empty">… un vēl ${searchList.length - 60}</div>` : ''); markSel();
}
function markSel() { $$('.search-item').forEach((b, i) => b.classList.toggle('sel', i === searchSel)); $$('.search-item')[searchSel]?.scrollIntoView({ block: 'nearest' }); }
function logSearch(q, force) {
  q = (q || '').trim(); if (q.length < 2) return;
  if (force || q !== logSearch.last) { logSearch.last = q; track('view_search_results', { search_term: q, results: searchList.length }); }
}
function pickSearch(i) {
  const r = searchList[i]; if (!r) return; closeModal();
  if (r.view) S.structView = r.view;
  if (r.act === 'openDoc') return openDoc(r.id, r.page, r.q);
  if (r.act === 'openNotes' && !r.go) return setTimeout(openNotes, 120);
  if (r.act === 'openWork') return setTimeout(() => openWorkAt(r.loc, r.quote), 120);
  if (r.go) go(r.go);
  // atrastā vieta lapā tiek atvērta un iezīmēta
  const modalActs = ['srcEdit', 'setDeadline', 'cloudQR', 'doiImport', 'projNew', 'pickWork', 'openNotes', 'notifPerm', 'soundTest'];
  if (r.go && !modalActs.includes(r.act) && r.t) setTimeout(() => focusBlock(r.focus || r.t), 120);
  if (r.act === 'srcEdit') setTimeout(() => ACT.srcEdit({ dataset: { id: r.id } }), 120);
  if (['setDeadline', 'cloudQR', 'doiImport', 'projNew', 'pickWork', 'openNotes'].includes(r.act) && ACT[r.act]) setTimeout(() => ACT[r.act]({ dataset: {} }), 150);
  if (['notifPerm', 'soundTest'].includes(r.act)) setTimeout(() => { const b = document.querySelector(`[data-act=${r.act}]`); if (b) { b.scrollIntoView({ block: 'center', behavior: 'smooth' }); b.classList.add('flash'); setTimeout(() => b.classList.remove('flash'), 2200); } }, 200);
}
Object.assign(ACT_EXTRA, {
  search() { openSearch(''); },
  searchPick(el) { logSearch($('#s-q')?.value, true); pickSearch(+el.dataset.i); },
  searchTry(el) { const i = $('#s-q'); i.value = el.dataset.q; i.dispatchEvent(new Event('input')); i.focus(); },
});
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('#gate')) openSearch(); } else if (e.key === '/' && !isTyping() && !$('#modal').classList.contains('on') && !$('#gate')) { e.preventDefault(); openSearch(); } });
