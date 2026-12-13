/* =========================================================
   VADLĪNIJAS: dokumentu bibliotēka, izvilkums, meklēšana
   ========================================================= */
const DOCS = new Map(); // id -> {id,name,kind,pages:[text],added}
const CATS = [
  ['apjoms', 'Apjoms un lappušu skaits', /apjom|lappus|\blpp\b|lapaspus|\blap(as|ām)\b|vārdu skait|zīmju skait|rakstzīm/giu],
  ['noform', 'Noformējums: fonts, rindstarpa, malas', /times new roman|arial|calibri|burtu (izmēr|lielum)|šrift|fontu?\b|\b\d{1,2}\s?pt\b|punkt(u|i|ā)\b|rindstarp|intervāl|atkāp|izlīdzin|lapas mal|mal(a|as|ām|u)\b|\b\d(,\d)?\s?cm\b/giu],
  ['strukt', 'Darba struktūra un daļas', /struktūr|titullap|anotācij|abstract|satur(s|a rādītāj)|ievad|nodaļ|apakšnodaļ|secinājum|priekšlikum|kopsavilkum|pielikum/giu],
  ['ievads', 'Ievada elementi (mērķis, uzdevumi, hipotēze)', /mērķ(is|a|i)\b|uzdevum|hipotēz|pētījuma (objekt|priekšmet|jautājum|metod|bāz)|aktualitāt|novitāt|pētāmais/giu],
  ['avoti', 'Avoti un literatūras saraksts', /avot|literatūr|bibliogrāf/giu],
  ['cites', 'Citēšana un atsauces', /citē|citāt|atsauc|\bapa\b|iso\s?690|harvard|zemsvītr/giu],
  ['tab', 'Tabulas, attēli, formulas', /tabul|attēl|zīmējum|diagramm|formul|grafik/giu],
  ['num', 'Numerācija', /numur|numerāc/giu],
  ['iesn', 'Iesniegšana, termiņi, aizstāvēšana', /iesnieg|termiņ|aizstāv|recenz|vērtēj|komisij|e-studij|turnitin|parakst/giu],
  ['etika', 'Ētika, plaģiāts, mākslīgais intelekts', /plaģiāt|ētik|godīgum|mākslīg\S*\s+intelekt|\bmi\b|chatgpt|personas dat|piekrišan/giu],
  ['valoda', 'Valoda un stils', /valod|stil(s|ā|u)\b|terminoloģ|personā|bezpersonisk/giu],
];
const OBLIG = /\bjā\p{L}+|nepieciešam|obligāt|drīkst|nedrīkst|ne mazāk|ne vairāk|vismaz|ieteicam|jābūt/iu;

async function loadDocs() { DOCS.clear(); (await idb.all('docs')).forEach(d => { if (!String(d.id).startsWith('__work')) DOCS.set(d.id, d); }); }
async function ensurePdfjs() {
  if (window.pdfjsLib) return;
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js');
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}
async function ensureMammoth() { if (!window.mammoth) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js'); }
const fixHyphen = t => t.replace(/(\p{L})[-­]\n(\p{Ll})/gu, '$1$2');
function chunkText(text) {
  const paras = text.split(/\n\s*\n|\n/).map(p => p.trim()).filter(Boolean), pages = []; let cur = '';
  paras.forEach(p => { if ((cur + p).length > 2800 && cur) { pages.push(cur.trim()); cur = ''; } cur += p + '\n'; });
  if (cur.trim()) pages.push(cur.trim()); return pages.length ? pages : [''];
}
async function addGuideFiles(files) {
  for (const file of files) {
    const ext = file.name.split('.').pop().toLowerCase();
    toast(`Apstrādā: ${file.name}…`);
    try {
      const r = await extractUnits(file); const kind = r.kind;
      const pages = r.pdf ? r.units.map(u => u.text) : chunkText(r.units.map(u => (u.section ? u.label + '\n' : '') + u.text).join('\n\n'));
      if (r.pdf && !pages.join('').trim()) toast('Šim PDF nav teksta slāņa (skenēts attēls) — izvilkums nebūs iespējams.', 'err');
      if (r.approx) toast('Vecais .doc formāts nolasīts aptuveni — ja iespējams, izmanto .docx vai PDF', 'err');
      const id = uid(), doc = { id, name: file.name, kind, pages, added: Date.now() };
      await idb.put('docs', doc); await idb.put('files', { id, name: file.name, blob: file });
      DOCS.set(id, doc); S.guidelines.push({ id, name: file.name, kind, pages: pages.length, added: doc.added, use: true });
      save(); track('guide_upload', { format: kind });
      if (typeof GOOGLE_ON !== 'undefined' && GOOGLE_ON && S.account && typeof cloudGuideUp === 'function' && tokenValid()) cloudGuideUp(id).catch?.(() => { }); // pieejami arī Word panelī un citās ierīcēs toast(`Pievienots: ${file.name} (${pages.length} ${kind === 'pdf' ? 'lpp.' : 'daļas'})`);
    } catch (e) { console.error(e); toast(`Neizdevās nolasīt ${file.name}: ${e.message}`, 'err'); }
  }
  if (current === 'vadlinijas') refresh();
}
const unitLabel = (kind, n) => kind === 'pdf' ? `${n}. lpp.` : `${n}. daļa`;
function splitSentences(text) {
  return text.replace(/\n(?=\p{Ll})/gu, ' ').split(/(?<=[.!?;])\s+(?=[\p{Lu}0-9•–\-])|\n+/u).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length >= 18 && s.length <= 600);
}
function extractRequirements() {
  const res = Object.fromEntries(CATS.map(c => [c[0], []]));
  S.guidelines.filter(g => g.use !== false).forEach(g => {
    const d = DOCS.get(g.id); if (!d) return;
    d.pages.forEach((pg, pi) => splitSentences(pg).forEach(sen => {
      CATS.forEach(([id, , re]) => {
        const m = sen.match(re); if (!m) return;
        let score = m.length + (/\d/.test(sen) ? 2 : 0) + (OBLIG.test(sen) ? 2 : 0);
        if (sen.length < 40) score -= 1;
        res[id].push({ text: sen, page: pi + 1, docId: d.id, docName: d.name, kind: d.kind, score });
      });
    }));
  });
  Object.keys(res).forEach(k => {
    const seen = new Set();
    res[k] = res[k].sort((a, b) => b.score - a.score).filter(x => { const key = norm(x.text).slice(0, 90); if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 14).sort((a, b) => a.docId.localeCompare(b.docId) || a.page - b.page);
  });
  return res;
}
function hl(text, re) { let h = esc(text); if (re) h = h.replace(new RegExp(re.source, 'giu'), m => `<mark>${m}</mark>`); return h.replace(/(\d+([.,]\d+)?)/g, '<b>$1</b>'); }
function snipHTML(x, re) {
  const inList = S.checklist.some(c => c.docId === x.docId && c.page === x.page && c.text === x.text);
  return `<div class="snip"><p>${hl(x.text, re)}</p><div class="meta">
    <span class="chip info">${ico('file', 'style="width:13px;height:13px"')} ${esc(x.docName)} · ${unitLabel(x.kind, x.page)}</span>
    <span class="spacer"></span>
    <button class="btn sm" data-act="openDoc" data-id="${x.docId}" data-page="${x.page}" data-q="${esc(x.text.slice(0, 60))}">${ico('eye')} Pārbaudīt oriģinālā</button>
    <button class="btn sm ${inList ? '' : 'primary'}" data-act="toChecklist" data-doc="${x.docId}" data-page="${x.page}" data-text="${esc(x.text)}" ${inList ? 'disabled' : ''}>${inList ? '✓ Sarakstā' : ico('plus') + ' Prasībām'}</button>
    <button class="btn sm icon ghost" data-act="copyPlain" data-text="${esc(x.text + ` (${x.docName}, ${unitLabel(x.kind, x.page)})`)}" title="Kopēt">${ico('copy')}</button></div></div>`;
}
let guideQuery = '';
PAGES.vadlinijas = {
  render() {
    const docs = S.guidelines;
    return `
    <div class="page-head"><div><h1>Vadlīniju izvilkums</h1><p>Metodiskie norādījumi, nolikumi, prasības — vienuviet un pārmeklējami</p></div>
      <div class="head-actions"><button class="btn primary" data-act="pickGuide">${ico('upload')} Pievienot dokumentu</button></div></div>
    ${warnBox('<b>Izvilkums ir automātisks un var kļūdīties</b> — izlaist prasību, paņemt nepilnu teikumu vai sajaukt kontekstu. Pie katra fragmenta norādīts dokuments un lappuse: <b>vienmēr pārbaudi oriģinālā</b>, pirms balsties uz to. Lappuse atbilst PDF faila lappusei, kas var atšķirties no drukātā numura.')}
    ${hint('vadlinijas', 'Kā izmantot vadlīniju izvilkumu', `<ol>
      <li>Pievieno savas augstskolas <b>metodiskās vadlīnijas</b> (PDF, DOCX, DOC, ODT, RTF, HTML vai TXT). Var pievienot vairākus dokumentus — piem., vadlīnijas, nolikumu un vadītāja piezīmes.</li>
      <li>Panelis nolasa tekstu un sakārto svarīgāko pa tēmām: apjoms, noformējums, struktūra, citēšana, iesniegšana u. c. Teikumi ar skaitļiem un vārdiem “jā…”, “nepieciešams”, “ne mazāk” tiek rādīti augstāk.</li>
      <li>Spied <b>Pārbaudīt oriģinālā</b>, lai atvērtu tieši to lappusi. <b>+ Prasībām</b> pievieno punktu tavam Prasību sarakstam.</li>
      <li>${S.account ? 'Fails glabājas šajā ierīcē; ar pogu ☁ to var saglabāt arī <b>tavā Google Drive</b>, lai tas būtu citās ierīcēs.' : 'Fails glabājas <b>tikai tavā pārlūkā</b>, uz internetu netiek sūtīts.'} Pirmajai PDF/DOCX apstrādei vajag internetu (ielādē lasīšanas bibliotēku).</li>
      <li>Skenētiem PDF bez teksta slāņa izvilkums nedarbosies.</li></ol>`)}
    <div class="grid cols-2" style="margin-bottom:16px">
      <section class="card">
        <div class="card-head"><h2>${ico('file')} Dokumenti</h2><span class="muted small">${docs.length}</span></div>
        <div class="drop" id="drop" data-act="pickGuide">${ico('upload', 'style="width:28px;height:28px"')}<div style="margin-top:6px"><b>Ievelc failu šeit</b> vai uzspied, lai izvēlētos</div><div class="small">PDF · DOCX · DOC · ODT · RTF · HTML · TXT</div></div>
        <div class="list" style="margin-top:12px">${docs.map(g => `<div class="item"><input type="checkbox" ${g.use !== false ? 'checked' : ''} data-act="guideUse" data-id="${g.id}" title="Iekļaut izvilkumā" style="margin-top:3px"><div class="body"><div class="title">${esc(g.name)}</div><div class="meta"><span class="chip">${g.kind.toUpperCase()}</span><span>${g.pages} ${g.kind === 'pdf' ? 'lpp.' : 'daļas'}</span><span>${fmtDate(g.added)}</span></div></div>
          <div class="acts">${!DOCS.has(g.id) ? `<button class="btn sm primary" data-act="cloudGuideDown" data-id="${g.id}" title="Lejupielādēt no tava Google Drive">${ico('download')} No Drive</button>` : `${S.account && !g.cloud ? `<button class="btn sm icon" data-act="cloudGuideUp" data-id="${g.id}" title="Sinhronizēt uz citām ierīcēm (tavs Google Drive)">☁</button>` : g.cloud ? '<span class="chip ok" title="Pieejams arī citās ierīcēs">☁ ✓</span>' : ''}<button class="btn sm icon" data-act="openDoc" data-id="${g.id}" data-page="1" title="Skatīt">${ico('eye')}</button>`}<button class="btn sm icon danger" data-act="delGuide" data-id="${g.id}" title="Dzēst">${ico('trash')}</button></div></div>`).join('')}</div>
      </section>
      <section class="card">
        <div class="card-head"><h2>${ico('search')} Meklēt vadlīnijās</h2></div>
        <input id="g-q" placeholder="Piem., rindstarpa, pielikum, avotu skaits…" value="${esc(guideQuery)}">
        <div class="row" style="margin-top:8px">${['apjoms', 'rindstarp', 'mal', 'citē', 'pielikum', 'anotācij', 'tabul', 'iesnieg'].map(w => `<button class="btn sm ghost" data-act="gq" data-q="${w}">${w}</button>`).join('')}</div>
        <div class="list" id="g-results" style="margin-top:12px;max-height:420px;overflow:auto"></div>
      </section>
    </div>
    <div id="extract">${docs.length ? '<div class="empty">Veido izvilkumu…</div>' : empty('Pievieno vismaz vienu dokumentu, lai redzētu izvilkumu.')}</div>`;
  },
  mount() {
    const drop = $('#drop');
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => addGuideFiles([...e.dataTransfer.files]));
    const q = $('#g-q'); q.addEventListener('input', debounce(() => { guideQuery = q.value; guideSearch(); }, 250)); guideSearch();
    if (S.guidelines.length) setTimeout(() => {
      const r = extractRequirements(), total = Object.values(r).reduce((a, b) => a + b.length, 0);
      $('#extract') && ($('#extract').innerHTML = `<div class="card-head"><h2 style="font-size:18px;font-family:var(--serif)">Svarīgākais pa tēmām</h2><span class="muted small">${total} fragmenti</span></div>` +
        CATS.map(([id, label, re]) => `<details class="cat" ${r[id].length && ['apjoms', 'noform', 'avoti'].includes(id) ? 'open' : ''}><summary>${label} <span class="chip ${r[id].length ? 'acc' : ''}">${r[id].length}</span></summary><div class="cat-body">${r[id].length ? r[id].map(x => snipHTML(x, re)).join('') : '<p class="muted small">Šajā tēmā nekas netika atrasts — pārbaudi dokumentu pats vai izmanto meklēšanu.</p>'}</div></details>`).join(''));
    }, 30);
  },
};
function guideSearch() {
  const box = $('#g-results'); if (!box) return;
  const q = guideQuery.trim(); if (q.length < 2) { box.innerHTML = '<p class="muted small">Ieraksti vismaz 2 burtus. Meklē arī pēc vārda daļas (piem., “pielikum”).</p>'; return; }
  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu'), out = [];
  S.guidelines.forEach(g => { const d = DOCS.get(g.id); if (!d) return; d.pages.forEach((pg, i) => splitSentences(pg).forEach(s => { if (re.test(s)) out.push({ text: s, page: i + 1, docId: d.id, docName: d.name, kind: d.kind }); })); });
  box.innerHTML = out.length ? `<p class="muted small">${out.length} rezultāti${out.length > 60 ? ' (rādīti pirmie 60)' : ''}</p>` + out.slice(0, 60).map(x => snipHTML(x, re)).join('') : '<p class="muted small">Nekas netika atrasts.</p>';
}
let viewer = null;
async function openDoc(id, page = 1, q = '') {
  const d = DOCS.get(id); if (!d) return toast('Dokuments nav atrasts — iespējams, tas ir izdzēsts.', 'err');
  let url = null; if (d.kind === 'pdf') { const f = await idb.get('files', d.isWork ? workFileId() : id); if (f?.blob) url = URL.createObjectURL(f.blob); }
  if (viewer?.url) URL.revokeObjectURL(viewer.url);
  viewer = { id, page: +page, q, url, tab: (d.kind === 'pdf' && !isMobile() && !q) ? 'pdf' : 'text' };
  drawViewer();
}
function drawViewer() {
  const v = viewer, d = DOCS.get(v.id), n = d.pages.length;
  let txt = esc(d.pages[v.page - 1] || '');
  let marked = false;
  if (v.q && v.q.length > 12) { const phrase = v.q.replace(/[…]/g, '').trim().split(/\s+/).map(w => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'); const re = new RegExp(`(${phrase})`, 'iu'); if (re.test(txt)) { txt = txt.replace(re, '<mark class="hit-main">$1</mark>'); marked = true; } }
  if (v.q && !marked) { const words = v.q.split(/\s+/).filter(w => w.length > 3).slice(0, 6).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); if (words.length) txt = txt.replace(new RegExp(`(${words.join('|')})`, 'giu'), '<mark>$1</mark>'); }
  openModal({
    title: `${esc(d.name)} · ${esc(d.labels?.[v.page - 1] || unitLabel(d.kind, v.page))}`,
    body: `<div class="row" style="margin-bottom:12px">
      ${d.kind === 'pdf' ? `<div class="seg"><button class="${v.tab === 'pdf' ? 'on' : ''}" data-act="vTab" data-k="pdf">Oriģināls (PDF)</button><button class="${v.tab === 'text' ? 'on' : ''}" data-act="vTab" data-k="text">Nolasītais teksts</button></div>` : ''}
      <span class="spacer"></span><button class="btn sm icon" data-act="vPage" data-d="-1" ${v.page <= 1 ? 'disabled' : ''}>${ico('up', 'style="transform:rotate(-90deg)"')}</button>
      <span class="small"><b>${v.page}</b> / ${n}</span><button class="btn sm icon" data-act="vPage" data-d="1" ${v.page >= n ? 'disabled' : ''}>${ico('up', 'style="transform:rotate(90deg)"')}</button></div>
      ${v.tab === 'pdf' && v.url ? `<iframe class="pdf-frame" src="${v.url}#page=${v.page}" title="PDF"></iframe><p class="help" style="margin-top:6px">Ja PDF neparādās (piem., telefonā), izvēlies “Nolasītais teksts”.</p>` : `<div class="page-text">${txt || '<span class="muted">Šajā lappusē teksts netika nolasīts.</span>'}</div>`}`,
    foot: `${d.isWork ? `<span class="small muted" style="margin-right:auto">Iezīmētā vieta tavā darbā. Labo to Word un ieliec jauno versiju.</span>` : `<span class="small muted" style="margin-right:auto">⚠ Pārliecinies, ka prasība oriģinālā skan tieši tā.</span>`}<button class="btn" data-act="closeModal">Aizvērt</button>`,
  });
  setTimeout(() => { const m = document.querySelector('#modal mark.hit-main, #modal mark'); if (m) m.scrollIntoView({ block: 'center' }); }, 60);
}

/* =========================================================
   LAPA: Prasību saraksts
   ========================================================= */
PAGES.prasibas = {
  render() {
    const cl = S.checklist, done = cl.filter(c => c.done).length, pct = cl.length ? Math.round(done / cl.length * 100) : 0;
    let list = cl; if (S.chkFilter === 'open') list = cl.filter(c => !c.done); else if (S.chkFilter === 'done') list = cl.filter(c => c.done);
    const groups = {}; list.forEach(c => (groups[c.cat || 'Cits'] = groups[c.cat || 'Cits'] || []).push(c));
    const cats = [...new Set(cl.map(c => c.cat || 'Cits'))];
    return `
    <div class="page-head"><div><h1>Prasību saraksts</h1><p>${done} no ${cl.length} izpildītas</p></div>
      <div class="head-actions"><button class="btn" data-act="chkExport">${ico('download')} Lejupielādēt</button><button class="btn" data-act="chkGeneric">${ico('plus')} Vispārīgie punkti</button>${cl.length ? `<button class="btn danger" data-act="chkClear">${ico('trash')} Dzēst visu</button>` : ''}</div></div>
    ${hint('prasibas', 'Kā lietot prasību sarakstu', `<ul><li>Šis ir tavs <b>pārbaudes saraksts</b> pirms iesniegšanas. Punkti nonāk šeit no Vadlīniju izvilkuma (poga <b>+ Prasībām</b>) vai tos pievieno pats.</li>
      <li>Punktiem no vadlīnijām ir norāde <b>dokuments · lappuse</b> — spied <b>Oriģināls</b>, lai pārliecinātos par precīzu formulējumu.</li>
      <li>“Vispārīgie punkti” ir tipiskas prasības, kas der lielākajai daļai darbu, bet <b>tavā augstskolā tās var atšķirties</b> — pielāgo vai dzēs.</li></ul>`)}
    <div class="card" style="margin-bottom:16px"><div class="row" style="margin-bottom:10px"><b style="font-size:22px">${pct}%</b><div class="progress" style="flex:1"><i style="width:${pct}%"></i></div></div>
      <div class="row"><input id="c-text" placeholder="Jauna prasība, piem., Rindstarpa 1,5" style="flex:3;min-width:220px"><input id="c-cat" placeholder="Kategorija" list="c-cats" style="flex:1;min-width:140px"><datalist id="c-cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist><button class="btn primary" data-act="chkAdd">${ico('plus')} Pievienot</button></div></div>
    <div class="seg" style="margin-bottom:14px">${[['all', 'Visas'], ['open', 'Neizpildītās'], ['done', 'Izpildītās']].map(([k, l]) => `<button class="${S.chkFilter === k ? 'on' : ''}" data-act="chkFilter" data-k="${k}">${l}</button>`).join('')}</div>
    ${Object.keys(groups).length ? Object.entries(groups).map(([cat, items]) => `<h3 style="font-size:13px;text-transform:uppercase;letter-spacing:.8px;color:var(--muted);margin:16px 0 8px">${esc(cat)} · ${items.filter(i => i.done).length}/${items.length}</h3>
      <div class="list">${items.map(c => `<div class="item ${c.done ? 'done' : ''}"><input type="checkbox" ${c.done ? 'checked' : ''} data-act="chkToggle" data-id="${c.id}" style="margin-top:3px"><div class="body"><div class="title" style="font-weight:500">${esc(c.text)}</div>
        <div class="meta">${c.docId ? `<span class="chip info">${esc(c.docName)} · ${unitLabel(c.kind, c.page)}</span><span class="chip warn">Pārbaudi oriģinālā</span>` : c.generic ? '<span class="chip">Vispārīgs — pielāgo savām vadlīnijām</span>' : '<span class="chip">Pievienots manuāli</span>'}${c.note ? `<span>📝 ${esc(c.note)}</span>` : ''}</div></div>
        <div class="acts">${c.docId && DOCS.has(c.docId) ? `<button class="btn sm" data-act="openDoc" data-id="${c.docId}" data-page="${c.page}" data-q="${esc(c.text.slice(0, 60))}">Oriģināls</button>` : ''}<button class="btn sm ghost icon" data-act="chkEdit" data-id="${c.id}" title="Labot">${ico('pen')}</button><button class="btn sm ghost icon danger" data-act="chkDel" data-id="${c.id}" title="Dzēst">${ico('trash')}</button></div></div>`).join('')}</div>`).join('') : empty('Saraksts ir tukšs.')}`;
  },
  mount() { $('#c-text').addEventListener('keydown', e => { if (e.key === 'Enter') ACT.chkAdd(); }); },
};

/* =========================================================
   LAPA: Iestatījumi un dati
   ========================================================= */
let fsHandle = null, fsNeedsPerm = false, fsLast = 0;
PAGES.iestatijumi = {
  render() {
    const s = S.settings, p = S.profile, fsOk = 'showSaveFilePicker' in window;
    const seg = (path, opts) => `<div class="seg">${opts.map(([k, l]) => `<button class="${getPath(path) === k ? 'on' : ''}" data-act="setSeg" data-path="${path}" data-k="${k}">${l}</button>`).join('')}</div>`;
    return `
    <div class="page-head"><div><h1>Iestatījumi un dati</h1><p>Viss saglabājas automātiski</p></div></div>
    ${hint('iestatijumi', 'Kur glabājas mani dati?', S.account ? `<ul><li>Dati glabājas <b>šajā ierīcē</b> un tiek automātiski sinhronizēti ar <b>tavu Google Drive</b> (slēptā lietotnes mapē, ko redzi tikai tu).</li><li>Pieslēdzoties ar to pašu Google kontu citā ierīcē, redzēsi tos pašus datus. Telefonam izmanto “Atvērt telefonā”.</li><li>Darba failu un vadlīniju dokumentus sinhronizē ar pogu ☁ — tā lieki neaizņemsi vietu.</li></ul>` : `<ul><li>Visi dati glabājas <b>tikai šajā pārlūkā šajā datorā</b> (localStorage un IndexedDB).</li>
      <li>Ja notīrīsi pārlūka datus vai atvērsi citā pārlūkā, datus neredzēsi. Regulāri <b>lejupielādē kopiju</b> vai <b>piesaisti failu datorā</b> (Chrome/Edge).</li>
      <li>Lai pārnestu uz citu datoru: “Lejupielādēt pilnu kopiju” → otrā datorā “Ielādēt kopiju no faila”.</li></ul>`)}
    ${permsCardHTML()}
    <div class="grid cols-2">
      ${accountCardHTML()}
      ${profileCardHTML()}
      ${schoolCardHTML()}
      ${aiSettingsHTML()}
      <section class="card"><div class="card-head"><h2>${ico('pen')} Darbs un profils</h2></div><div class="form-grid">
        <label class="f">Tavs vārds<input data-bind="profile.name" value="${esc(p.name)}" placeholder="Vārds Uzvārds"></label>
        <label class="f">Darba veids<select data-bind="profile.workType">${['Bakalaura darbs', 'Maģistra darbs', 'Diplomdarbs', 'Kursa darbs', 'Promocijas darbs', 'Cits darbs'].map(x => `<option ${p.workType === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
        <label class="f wide">Darba nosaukums<input data-bind="profile.title" value="${esc(p.title)}" placeholder="Darba tēma"></label>
        <label class="f">Darba vadītājs<input data-bind="profile.supervisor" value="${esc(p.supervisor)}"></label>
        <label class="f">Augstskola / programma<input data-bind="profile.university" value="${esc(p.university)}"></label></div></section>
      <section class="card"><div class="card-head"><h2>${ico('target')} Termiņš un mērķi</h2></div><div class="form-grid">
        <label class="f">Iesniegšanas termiņš<input type="datetime-local" data-bind="settings.deadline" value="${esc(s.deadline || '')}"><span class="help">Ieraksti savu termiņu (no vadlīnijām vai vadītāja). Atstāj tukšu, ja vēl nezini.</span></label>
        <label class="f">Vārdu mērķis (viss darbs)<input type="number" min="0" step="500" data-bind="settings.wordGoal" data-type="number" value="${s.wordGoal}"><span class="help">≈300 vārdi = 1 lpp. (12 pt, 1,5 rindstarpa)</span></label>
        <label class="f">Min. avotu skaits<input type="number" min="0" data-bind="settings.minSources" data-type="number" value="${s.minSources}"></label>
        <label class="f">Min. % svešvalodu avotu<input type="number" min="0" max="100" data-bind="settings.foreignMin" data-type="number" value="${s.foreignMin}"></label>
        <label class="f">“Jauns avots” — ne vecāks par (gadi)<input type="number" min="1" max="50" data-bind="settings.recentYears" data-type="number" value="${s.recentYears}"></label>
        <p class="help wide">Šos skaitļus paņem no savām metodiskajām vadlīnijām (sk. Vadlīniju izvilkums → Apjoms, Avoti).</p></div></section>
      ${colorCardHTML()}
      <section class="card"><div class="card-head"><h2>${ico('sun')} Izskats</h2></div><div class="stack">
        <div class="row"><span style="min-width:140px">Režīms</span>${seg('settings.theme', [['light', 'Gaišais'], ['dark', 'Tumšais'], ['system', 'Kā sistēmā']])}</div>
        <div class="row"><span style="min-width:140px">Redaktora fonts</span>${seg('settings.editorFont', [['serif', 'Ar serifiem'], ['sans', 'Bez serifiem']])}</div>
        <label class="row"><span style="min-width:140px">Teksta izmērs</span><input type="range" min="14" max="26" data-bind="settings.editorSize" data-type="number" value="${s.editorSize}" style="flex:1;max-width:260px"><b>${s.editorSize}px</b></label></div></section>
      <section class="card"><div class="card-head"><h2>${ico('book')} Avotu stils</h2></div><div class="stack">
        <div class="row"><span style="min-width:140px">Stils</span>${seg('settings.style', [['apa', 'APA 7'], ['iso', 'ISO 690']])}</div>
        <div class="row"><span style="min-width:140px">Saīsinājumi</span>${seg('settings.refLang', [['lv', 'Latviski (u. c., b. g.)'], ['en', 'Angliski (et al., n.d.)']])}</div>
        <p class="help">Ja tavas vadlīnijas prasa citu stilu, ģenerētais teksts būs jāpielāgo manuāli.</p></div></section>
      <section class="card"><div class="card-head"><h2>${ico('shield')} CHEAKER savienojums</h2></div><div class="stack">
        <label class="f">CHEAKER adrese<input data-bind="settings.cheakerUrl" value="${esc(s.cheakerUrl || '')}" placeholder="https://cadet-tools.github.io/cheaker/"></label>
        <p class="help">Uz šo adresi “Mans darbs → Pārbaudīt CHEAKER” nosūta tavu darba failu (pārlūka ietvaros, bez servera). Noklusējums — cadet-tools.github.io/cheaker.</p></div></section>
      <section class="card"><div class="card-head"><h2>${ico('sparkle')} Motivācija</h2></div><div class="stack">
        <label class="row nowrap"><input type="checkbox" data-bind="settings.showQuotes" ${s.showQuotes ? 'checked' : ''}> Rādīt motivējošas domas pārskatā</label>
        <label class="f">Mani citāti (katrs savā rindā)<textarea rows="4" data-bind="settings.customQuotes" placeholder="Pēc aizstāvēšanas — atvaļinājums!">${esc(s.customQuotes)}</textarea></label></div></section>
      <section class="card"><div class="card-head"><h2>${ico('save')} Dati un kopijas</h2></div><div class="stack">
        <div class="row"><button class="btn primary" data-act="exportAll">${ico('download')} Lejupielādēt pilnu kopiju</button><button class="btn" data-act="importPick">${ico('upload')} Ielādēt kopiju no faila</button></div>
        <p class="help">Pēdējā kopija: <b>${S.lastBackup ? fmtDT(S.lastBackup) : 'vēl nav veidota'}</b>. Kopijā ir viss: teksts, avoti, uzdevumi, vadlīniju dokumenti un momentuzņēmumi.</p>
        <hr class="sep">
        <b>Automātiska saglabāšana failā datorā</b>
        ${fsOk ? (fsHandle ? `<div class="row"><span class="chip ${fsNeedsPerm ? 'warn' : 'ok'}">${fsNeedsPerm ? 'Jāatjauno atļauja' : '✓ Piesaistīts'}: ${esc(S.fsName || fsHandle.name)}</span>${fsNeedsPerm ? `<button class="btn sm primary" data-act="fsReconnect">Atjaunot</button>` : ''}<button class="btn sm danger" data-act="fsDisconnect">Atvienot</button></div><p class="help">Pēdējoreiz rakstīts: ${fsLast ? fmtDT(fsLast) : '—'}. Pēc pārlūka restartēšanas spied “Atjaunot”.</p>`
        : `<button class="btn" data-act="fsConnect">${ico('link')} Izvēlēties failu datorā</button><p class="help">Izvēlies vietu (piem., mapi “Dokumenti” vai OneDrive/Google Drive sinhronizēto mapi) — katra izmaiņa tiks ierakstīta arī tur.</p>`)
        : `<p class="help">Šis pārlūks neatbalsta tiešu rakstīšanu failā (to atbalsta Chrome un Edge datorā). Izmanto “Lejupielādēt pilnu kopiju”.</p>`}
        <hr class="sep"><div class="row"><span class="small muted" id="storage-est">Aprēķina aizņemto vietu…</span><span class="spacer"></span><button class="btn sm danger" data-act="wipeAll">${ico('trash')} Dzēst visus datus</button></div></div></section>
    </div>`;
  },
  async mount() {
    fillPerms();
    try { const e = await navigator.storage.estimate(); const p = await navigator.storage.persisted?.(); $('#storage-est').innerHTML = `Aizņemts ~${(e.usage / 1048576).toFixed(1)} MB · ${p ? '✓ aizsargāts pret automātisku dzēšanu' : 'pārlūks var notīrīt, ja trūkst vietas'}`; } catch (e) { $('#storage-est').textContent = ''; }
  },
};
function getPath(path) { return path.split('.').reduce((o, k) => o?.[k], S); }
function setPath(path, v) { const ks = path.split('.'), last = ks.pop(); ks.reduce((o, k) => o[k], S)[last] = v; }

/* --- Kopijas, imports, fails datorā --- */
const blobToDataURL = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
async function exportAll() {
  const mine = new Set([workDocId(), workFileId(), ...S.guidelines.map(g => g.id)]);
  const docs = (await idb.all('docs')).filter(d => mine.has(d.id)), files = (await idb.all('files')).filter(f => mine.has(f.id)), snaps = await idb.all('snapshots'), filesOut = [];
  for (const f of files) if (f.blob) filesOut.push({ id: f.id, name: f.name, data: await blobToDataURL(f.blob) });
  S.lastBackup = Date.now();
  download(JSON.stringify({ app: 'terminalis', version: 5, exported: new Date().toISOString(), project: curProj().title, state: S, docs, files: filesOut, snapshots: snaps }), `terminalis-${curProj().title.replace(/[^\p{L}\d]+/gu, '-').slice(0, 40)}-${dKey()}.json`, 'application/json');
  save(); track('export_backup'); toast('Kopija lejupielādēta'); if (current === 'parskats' || current === 'iestatijumi') refresh();
}
async function importFile(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'terminalis' || !data.state) throw new Error('Tā nav WriteVibe kopija');
    if (!(await askOK(`Ielādēt kopiju no ${data.exported ? new Date(data.exported).toLocaleString('lv-LV') : 'faila'}? Tiks aizstāti darba “${curProj().title}” dati (citi darbi netiek skarti).`))) return;
    const acc = S.account, oldG = S.guidelines.map(g => g.id);
    S = applyGlobal(deepMerge(defaultState(), data.state)); S.account = acc; S.meta = { ...(S.meta || {}), updatedAt: Date.now(), lastRemote: 1 };
    const remap = id => String(id).startsWith('__workfile') ? workFileId() : String(id).startsWith('__work') ? workDocId() : id;
    for (const id of [workDocId(), workFileId(), ...oldG]) { await idb.del('docs', id); await idb.del('files', id); }
    if (data.docs) { for (const d of data.docs) await idb.put('docs', { ...d, id: remap(d.id) }); }
    if (data.files) { for (const f of data.files.filter(x => !String(x.id).startsWith('fsHandle'))) { f.id = remap(f.id); const b = await (await fetch(f.data)).blob(); await idb.put('files', { id: f.id, name: f.name, blob: b }); } }
    if (data.snapshots) for (const s of data.snapshots) await idb.put('snapshots', s);
    await loadDocs(); await loadWork(); localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); applyTheme(); render(); scheduleSync(); toast('Kopija ielādēta');
  } catch (e) { toast('Neizdevās ielādēt: ' + e.message, 'err'); }
}
const writeFsSoon = debounce(() => writeFs(), 2500);
async function writeFs() {
  if (!fsHandle) return;
  try {
    if ((await fsHandle.queryPermission({ mode: 'readwrite' })) !== 'granted') { fsNeedsPerm = true; updateSavePill(); return; }
    const w = await fsHandle.createWritable();
    await w.write(JSON.stringify({ app: 'terminalis', version: 5, exported: new Date().toISOString(), state: S }));
    await w.close(); fsLast = Date.now(); fsNeedsPerm = false;
  } catch (e) { console.warn('Faila rakstīšana', e); }
  updateSavePill();
}
function updateSavePill() {
  const t = $('#save-text'); if (!t) return;
  if (syncLabel()) return updateSyncUI();
  t.textContent = saveFailed ? 'Kļūda — atmiņa pilna!' : fsHandle ? (fsNeedsPerm ? 'Pārlūkā · failam vajag atļauju' : 'Saglabāts pārlūkā un datorā') : 'Saglabāts pārlūkā';
}

/* =========================================================
   LAPA: Palīdzība
   ========================================================= */
PAGES.palidziba = {
  render() {
    return `
    <div class="page-head"><div><h1>Palīdzība</h1><p>Kā ātri sākt un ko var šis panelis</p></div></div>
    <div class="grid cols-2">
      <section class="card"><div class="card-head"><h2>${ico('play')} Ātrais starts (5 minūtes)</h2></div><ol style="padding-left:20px" class="stack">
        <li><a href="#iestatijumi" data-go="iestatijumi" data-focus="Darbs un profils">Iestatījumos</a> ieraksti darba nosaukumu, <b>termiņu</b> un <b>vārdu mērķi</b>.</li>
        <li><a href="#vadlinijas" data-go="vadlinijas">Vadlīniju izvilkumā</a> pievieno savas augstskolas metodiskos norādījumus (PDF) un pārnes svarīgāko uz <b>Prasību sarakstu</b>.</li>
        <li>Raksti darbu Word kā parasti. Sadaļā <a href="#darbs" data-go="darbs">Mans darbs</a> ieliec failu ik pa laikam: redzēsi vārdu skaitu, nodaļas, atsauču pārbaudi un vari to nosūtīt uz <b>CHEAKER</b>.</li>
        <li>Katru izlasīto avotu uzreiz ieliec <a href="#avoti" data-go="avoti">Avotu bibliotēkā</a> ar piezīmēm un lappusēm.</li>
        <li>Pirms vadītāja tikšanās un iesniegšanas atver <a href="#parbaude" data-go="parbaude">Avotu pārbaudi</a> (arī “Vai avoti eksistē”) un <a href="#prasibas" data-go="prasibas">Prasību sarakstu</a>.</li>
        <li>Pirms aizstāvēšanas atver <a href="#aizstavesana" data-go="aizstavesana">Aizstāvēšanu</a>: atbildi uz jautājumiem un sagatavo slaidus pēc plāna.</li>
        <li>Reizi nedēļā <b>lejupielādē kopiju</b> (Iestatījumi → Dati).</li></ol></section>
      <section class="card"><div class="card-head"><h2>${ico('list')} Sadaļas</h2></div><div class="table-wrap"><table><tbody>
        <tr><td><b>Pārskats</b></td><td>Termiņa atskaite, dienas temps, progress, sērija, sasniegumi</td></tr>
        <tr><td><b>Mans darbs</b></td><td>Ieliec Word/PDF: apjoms pa nodaļām, struktūra, atsauces ↔ avotu saraksts, tabulas/attēli, noformējums, versiju vēsture, CHEAKER pārbaude, vadītāja piezīmes</td></tr>
        <tr><td><b>Uzdevumi</b></td><td>Darāmie darbi ar prioritāti un termiņu</td></tr>
        <tr><td><b>Fokuss</b></td><td>Pomodoro taimeris, statistika, fona mūzika</td></tr>
        <tr><td><b>Aizstāvēšana</b></td><td>Iespējamie jautājumi no tava darba ar vietu atbildēm, prezentācijas plāns pa slaidiem ar laiku, ar AI — slaidu saturs, komisijas jautājumi un runas teksts</td></tr>
        <tr><td><b>Avotu bibliotēka</b></td><td>APA 7 / ISO 690 ģenerators, ielāde pēc DOI, ISBN vai nosaukuma (izvēlies īsto no atrastajiem), piezīmes</td></tr>
        <tr><td><b>Avotu pārbaude</b></td><td>Kļūdas ierakstos, necitēti avoti, atsauces bez avota, statistika; <b>“Vai avoti eksistē”</b> — katru avotu meklē Crossref un OpenAlex datubāzēs un parāda, ja autors vai gads atšķiras vai DOI neeksistē</td></tr>
        <tr><td><b>Datu bāzes</b></td><td>Savs datu bāzu saraksts, ātrā meklēšana, meklēšanas žurnāls</td></tr>
        <tr><td><b>Rīki</b></td><td>Valodas, tulkošanas, terminoloģijas, avotu un AI rīki ar padomiem; saišu un formatējuma tīrītājs; gatavas AI uzvednes</td></tr>
        <tr><td><b>Struktūras paraugi</b></td><td>Darba uzbūve 9 nozarēs, apjoms, metodes, formulējumu paraugi, Word veidne ar pareiziem stiliem</td></tr>
        <tr><td><b>Vadlīnijas</b></td><td>Prasību izvilkums no PDF/DOCX ar lappušu norādēm</td></tr></tbody></table></div></section>
      <section class="card"><div class="card-head"><h2>${ico('settings')} Īsinājumtaustiņi</h2></div><div class="stack small">
        <div><kbd>Ctrl</kbd> + <kbd>K</kbd> vai <kbd>/</kbd> — meklēt visā panelī</div>
        <div><kbd>Esc</kbd> — aizvērt logu / izvēlni</div>
        <div><kbd>Alt</kbd> + <kbd>1</kbd>…<kbd>9</kbd> — pāriet uz sadaļu</div></div></section>
      <section class="card"><div class="card-head"><h2>${ico('shield')} Privātums un drošība</h2></div><p class="small">${S.account ? 'Panelis darbojas tavā pārlūkā, un dati sinhronizējas tikai ar <b>tavu paša Google Drive</b> (slēptā rīka mapē) — izstrādātājam servera nav, un tavus datus neviens cits neredz.' : 'Panelis darbojas pilnībā tavā pārlūkā. Darba fails, avoti un dokumenti netiek sūtīti uz serveri.'} Nosūtot darbu uz CHEAKER, fails tiek nodots citai cilnei tavā pārlūkā (arī tur bez servera). Internets tiek izmantots tikai: DOI/ISBN ielādei (Crossref, Open Library), PDF/DOCX lasīšanas bibliotēkas ielādei (cdnjs) un saitēm, kuras atver pats. Panelis neraksta darbu tavā vietā un neaizstāj vadītāja vai vadlīniju norādes.</p></section>
      <section class="card" style="grid-column:1/-1"><div class="card-head"><h2>${ico('help')} Biežākie jautājumi</h2></div><div class="stack small">
        <details><summary><b>Atvēru paneli citā datorā — kur ir mani dati?</b></summary><p style="margin-top:6px">${S.account ? 'Pieslēdzies ar to pašu Google kontu — darbi, avoti, uzdevumi, progress un ieliktais darba fails sinhronizējas caur tavu Google Drive automātiski. Statusu rāda savienojuma josla augšā.' : 'Bez Google pieslēgšanās dati glabājas tajā pārlūkā, kurā tos ievadīji. Pieslēdzies ar Google, lai tie būtu visās ierīcēs, vai pārnes ar “Lejupielādēt pilnu kopiju” → “Ielādēt kopiju no faila”.'}</p></details>
        <details><summary><b>Vai izvilkumam no vadlīnijām var pilnībā uzticēties?</b></summary><p style="margin-top:6px">Nē. Tas palīdz ātri atrast vietas dokumentā, bet var kļūdīties. Tāpēc pie katra fragmenta ir lappuse un poga “Pārbaudīt oriģinālā”.</p></details>
        <details><summary><b>Kāpēc vārdu vai lappušu skaits atšķiras no Word?</b></summary><p style="margin-top:6px">Panelis skaita pamatteksta vārdus (no Ievada līdz avotu sarakstam, bez satura, anotācijas un pielikumiem). Lappuses ir aptuvenas (300 vārdi/lpp.) — precīzo skaitu skaties Word.</p></details>
        <details><summary><b>Kas ir CHEAKER?</b></summary><p style="margin-top:6px">Rīks pasniedzēju detalizētai darbu analīzei un daļa no WriteVibe. Rīks neaizstāj oficiālus pārbaudes rīkus kā Turnitin, bet spēj analizēt darbus to pārbaudei uz plaģiātu un MI kā neatkarīgs analizators.</p></details>
        <details><summary><b>Vai var lietot telefonā?</b></summary><p style="margin-top:6px">Jā — izkārtojums pielāgojas jebkuram ekrānam. To var instalēt kā lietotni — sk. sadaļu <a href="#instalet" data-go="instalet">Instalēt lietotni</a>. Pieslēdzoties ar to pašu Google kontu, telefonā redzi to pašu, ko datorā.</p></details>
      </div></section>
    </div>
`;
  },
};

/* =========================================================
   LAPAS: Par rīku un Privātuma politika
   ========================================================= */
PAGES.par = {
  render() {
    return `
    <div class="page-head"><div><h1>Par rīku</h1><p>WriteVibe v${APP_VERSION} · akadēmiskā darba panelis</p></div></div>
    <div class="grid cols-2">
      <section class="card"><div class="card-head"><h2>${ico('info')} Kas ir WriteVibe</h2></div>
        <p>WriteVibe ir bezmaksas tīmekļa panelis, kas palīdz studentam izstrādāt bakalaura, maģistra, diplomdarbu vai kursa darbu. Pašu darbu raksti Word. Panelī seko termiņam un progresam, pārbaudi darbu, kārto avotus, izvelc prasības no metodiskajām vadlīnijām un strādā fokusētos posmos.</p>
        <p style="margin-top:10px">Panelis <b>neraksta darbu tavā vietā</b> un neaizstāj darba vadītāja, recenzenta vai augstskolas vadlīniju norādes. Automātiskās pārbaudes rāda, kur ir vērts paskatīties. Gala lēmumu pieņem cilvēks.</p></section>
      <section class="card"><div class="card-head"><h2>${ico('pen')} Izstrādātājs</h2></div>
        <div class="row nowrap" style="gap:14px;align-items:center"><div class="brand-mark" style="width:56px;height:56px;flex:none">${$('.brand-mark')?.innerHTML || ''}</div>
          <div><b style="font-size:18px">CADET.LV</b><div class="muted">Izstrāde, dizains un saturs</div></div></div>
        <hr class="sep"><div class="stack small">
          <div>Versija: <b>v${APP_VERSION}</b> <button class="btn sm" data-act="checkUpdates" style="margin-left:6px">${ico('refresh')} Pārbaudīt atjauninājumus</button></div>
          <div>Saistītais rīks: <a href="${esc(S.settings.cheakerUrl || 'https://cadet-tools.github.io/cheaker/')}" target="_blank" rel="noopener">CHEAKER</a> — darbu pārbaude instruktoriem un pasniedzējiem</div>
          <div>Ieteikumi un kļūdu ziņojumi: <b>CADET.LV</b></div></div></section>
      <section class="card"><div class="card-head"><h2>${ico('list')} Iespējas</h2></div><ul style="padding-left:18px" class="stack small">
        <li><b>Mans darbs</b>: Word/PDF pārbaude (apjoms, struktūra, atsauces ↔ avotu saraksts, tabulas un attēli, noformējums), versiju vēsture, nodaļu statuss un vadītāja piezīmes</li>
        <li><b>CHEAKER savienojums</b>: neatkarīgs papildu pārbaudes rīks CHEAKER</li>
        <li><b>Avoti</b>: APA 7 un ISO 690 ģenerators, ielāde pēc DOI/ISBN, kvalitātes pārbaude, datu bāzes un meklēšanas žurnāls</li>
        <li><b>Vadlīnijas</b>: prasību izvilkums ar dokumenta un lappuses norādi, prasību saraksts</li>
        <li><b>Plānošana</b>: termiņa atskaite, temps, uzdevumi, fokusa taimeris, sasniegumi</li>
        <li>Darbojas datorā, planšetē un telefonā, ir gaišais un tumšais režīms, var instalēt kā lietotni un lietot bezsaistē</li></ul></section>
      <section class="card"><div class="card-head"><h2>${ico('book')} Izmantotās bibliotēkas</h2></div><div class="table-wrap"><table><thead><tr><th>Bibliotēka</th><th>Lietojums</th><th>Licence</th></tr></thead><tbody>
        <tr><td>pdf.js 3.11 (Mozilla)</td><td>PDF teksta nolasīšana</td><td>Apache 2.0</td></tr>
        <tr><td>mammoth.js 1.6</td><td>Word (.docx) teksta nolasīšana</td><td>BSD-2-Clause</td></tr>
        <tr><td>academic.js</td><td>Akadēmiskā pārbaude (kopīga ar CHEAKER)</td><td>CADET.LV</td></tr>
        <tr><td>Crossref REST API, OpenAlex API, Open Library API</td><td>Avotu dati pēc DOI / ISBN / nosaukuma, avotu esamības pārbaude</td><td>Publiski API</td></tr><tr><td>refcheck.js, defense.js</td><td>Avotu esamības pārbaude, jautājumi aizstāvēšanai (kopīgi ar CHEAKER)</td><td>CADET.LV</td></tr></tbody></table></div>
        <p class="help" style="margin-top:8px">Bibliotēkas tiek ielādētas no cdnjs.cloudflare.com tikai tad, kad tās vajadzīgas.</p></section>
      <section class="card" style="grid-column:1/-1"><div class="card-head"><h2>${ico('alert')} Atbildības ierobežojums</h2></div>
        <p class="small">Rīks tiek nodrošināts “tāds, kāds tas ir”. Automātiskā analīze (vārdu skaits, atsauču salīdzināšana, prasību izvilkums, CHEAKER pazīmes) var būt neprecīza vai nepilnīga. Pirms iesniegšanas pārbaudi darbu pēc savas augstskolas oficiālajām vadlīnijām un vadītāja norādēm. Izstrādātājs neatbild par datu zudumu pārlūkā. Regulāri veido kopiju (<a href="#iestatijumi" data-go="iestatijumi" data-focus="Dati un kopijas">Iestatījumi → Dati</a>).</p></section>
    </div>`;
  },
};
PAGES.privatums = {
  render() {
    return `<div class="page-head"><div><h1>Privātuma politika</h1><p>WriteVibe v${APP_VERSION} · <a href="privacy.html" target="_blank" rel="noopener">atvērt atsevišķā lapā</a></p></div></div>
    <section class="card pp">${PRIVACY_HTML}</section>`;
  },
};
