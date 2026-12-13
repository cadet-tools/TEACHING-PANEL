/* =========================================================
   WORD SĀNU PANELIS (Office Add-in)
   Darbojas tikai, kad WriteVibe atvērts Word iekšā (word.html).
   - dzīvā analīze tieši no atvērtā dokumenta (bez jaunas versijas ielikšanas)
   - meklēšana / analīzes norādes → atlasa vietu Word
   - teksts no rīka → Word pie kursora; atlasītais teksts no Word → rīkā
   - versijas automātiski (ik 30 min, ja mainījies) + Google Drive
   ========================================================= */
const WORD_MODE = window.WV_HOST === 'word';
let wordParas = null, wordBound = false, wordReady = false, wordBusy = false, wordLastSig = '', wordLastFull = 0, wordLastUp = 0, wordState = 'gaida', wordTimer = null, wordName = '';
const WORD_FULL_MIN = 12000, WORD_VER_MS = 30 * 60000, WORD_UP_MS = 10 * 60000;

function wordInit() {
  if (!WORD_MODE) return;
  document.documentElement.classList.add('in-word');
  // Word panelī vienmēr šaurā (telefona) izkārtojums, arī ja paneli izvelk platu
  try { for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } for (const r of rs) if (r.media && /max-width:\s*(760|1024|1180|1380)px/.test(r.media.mediaText)) r.media.mediaText = /min-width:\s*761px/.test(r.media.mediaText) ? 'not all' : /min-width/.test(r.media.mediaText) ? r.media.mediaText : 'all'; } } catch (e) { }
  if (!window.Office) { wordState = 'Office.js nav ielādēts'; return wordPaint(); }
  WORK = null; if (current !== 'darbs') go('darbs'); else refresh();
  Office.onReady(info => {
    if (info.host !== Office.HostType.Word) { wordState = 'nav Word'; return wordPaint(); }
    wordReady = true; wordState = 'savienots';
    wordName = wordDocName();
    // dokuments ↔ WriteVibe darbs: katram Word dokumentam savs darbs
    // agrāk nesaglabātam dokumentam piesaistīts darbs → tagad saglabātais fails
    if (S.work.wordDoc === WORD_UNSAVED && wordName !== WORD_UNSAVED) { S.work.wordDoc = wordName; save(); }
    if (S.work.wordDoc === wordName) wordBound = true;
    else {
      const other = PROJ.list.find(p => p.id !== PROJ.current && readJSON(projKey(p.id))?.work?.wordDoc === wordName);
      if (other) { toast(`Atver darbu “${other.title}”…`); switchProject(other.id); return; }
      if (!(S.work.versions || []).length) { S.work.wordDoc = wordName; save(); wordBound = true; }
    }
    wordPaint();
    try { Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, () => wordSchedule()); } catch (e) { }
    wordTimer = setInterval(() => { if (!document.hidden) wordCheck(); }, 5000);
    setTimeout(() => wordRefresh(true), 600);
    track('word_panel_open');
  });
}
const wordSchedule = debounce(() => wordCheck(), 2500);

/* --- izmaiņu pārbaude: lēti nolasa tekstu, pilna analīze tikai pēc izmaiņām --- */
// dokumenta nosaukums no Word (nesaglabātam — “Word dokuments.docx”)
function wordDocName() {
  const url = Office.context.document.url || '';
  let n = decodeURIComponent(url.split(/[\\/]/).pop() || '').replace(/\?.*$/, '') || WORD_UNSAVED;
  if (!/\.docx$/i.test(n)) n = n.replace(/\.[a-z0-9]+$/i, '') + '.docx';
  return n;
}
const WORD_UNSAVED = 'Word dokuments.docx';
// Pēc Save As dokumentam ir jauns nosaukums — piesaistītais darbs pāriet uz to
function wordRenameCheck() {
  let n; try { n = wordDocName(); } catch (e) { return; }
  if (!n || n === wordName) return;
  const old = wordName; wordName = n;
  if (wordBound && S.work.wordDoc === old) { S.work.wordDoc = n; (S.work.versions || []).forEach(v => { if (v.source === 'word' && v.name === old) v.name = n; }); save(); toast(`Darbs saistīts ar “${n}”`); }
  else if (!wordBound && S.work.wordDoc === n) { wordBound = true; $('#word-bind')?.remove(); }
  wordLastSig = ''; wordPaint(); if (['darbs', 'parskats'].includes(current)) refresh();
}
async function wordCheck() {
  if (!wordReady || wordBusy) return;
  wordRenameCheck();
  try {
    const sig = await wordSig();
    if (sig !== wordLastSig && Date.now() - wordLastFull > WORD_FULL_MIN) { wordLastSig = sig; await wordRefresh(false); }
    else if (sig !== wordLastSig) { wordState = 'izmaiņas…'; wordPaint(); }
  } catch (e) { console.warn('word check', e); }
}

const wordSig = () => Word.run(async ctx => { const b = ctx.document.body; b.load('text'); await ctx.sync(); const t = b.text || ''; let h = 0; for (let i = 0; i < t.length; i += 7) h = (h * 31 + t.charCodeAt(i)) | 0; return t.length + ':' + h; });
/* --- dokuments kā .docx fails (tas pats ceļš, kā ieliekot failu) --- */
function wordFile() {
  return new Promise((res, rej) => Office.context.document.getFileAsync(Office.FileType.Compressed, { sliceSize: 4194304 }, r => {
    if (r.status !== Office.AsyncResultStatus.Succeeded) return rej(new Error(r.error?.message || 'neizdevās nolasīt dokumentu'));
    const f = r.value, n = f.sliceCount, parts = []; let i = 0;
    const next = () => f.getSliceAsync(i, s => {
      if (s.status !== Office.AsyncResultStatus.Succeeded) { f.closeAsync(); return rej(new Error(s.error?.message || 'kļūda lasot')); }
      parts.push(new Uint8Array(s.value.data)); if (++i < n) next(); else { f.closeAsync(); res(new File(parts, wordName, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })); }
    });
    next();
  }));
}
async function wordRefresh(newVersion) {
  if (!wordReady || wordBusy) return; wordBusy = true; wordState = 'analizē…'; wordPaint();
  try {
    try { wordLastSig = await wordSig(); } catch (e) { }
    const file = await wordFile(); wordLastFull = Date.now();
    try { wordParas = await Word.run(async ctx => { const ps = ctx.document.body.paragraphs; ps.load('items/text'); await ctx.sync(); return ps.items.map(p => p.text || ''); }); } catch (e) { wordParas = null; }
    const { units, headings, kind } = await extractUnits(file);
    const acad = ACAD.analyze(units, { glossary: S.terms }); const mainText = acad.mainText; delete acad.mainText;
    WORK = { id: workDocId(), name: file.name, units, acad, mainText, headings, addedAt: Date.now(), acadVer: ANALYSIS_VER, word: true };
    if (!wordBound) { wordState = 'nav saistīts ar darbu'; wordBusy = false; wordPaint(); if (['darbs', 'parskats', 'parbaude'].includes(current)) refresh(); return; }
    await idb.put('docs', WORK); await idb.put('files', { id: workFileId(), name: file.name, blob: file });
    const prev = lastVersion();
    const data = { at: Date.now(), name: file.name, kind, size: file.size, words: acad.words, mainWords: acad.mainWords, pagesEst: acad.pagesEst, cites: acad.cites, refs: acad.refsCount, orphan: acad.orphan.length, uncited: acad.uncited.length, counts: acad.counts, headings };
    const sameSession = prev?.source === 'word' && Date.now() - (prev.started || prev.at) < WORD_VER_MS;
    let created = false;
    if (newVersion === 'force' || !sameSession) {
      if (!prev || newVersion === 'force' || prev.words !== data.words) { S.work.versions.unshift({ id: uid(), started: Date.now(), source: 'word', cheaker: null, ...data }); S.work.versions = S.work.versions.slice(0, 100); created = true; if (!prev) { const d = today(); d.start = data.mainWords || data.words || 0; } }
    } else Object.assign(prev, data);
    trackWords(); save(); checkAch();
    wordState = 'atjaunots ' + new Date().toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit' });
    if (created && newVersion === 'force') toast(`Versija saglabāta: ${nf(data.mainWords)} vārdi`, 'ok');
    if (S.account && GOOGLE_ON && (created || Date.now() - wordLastUp > WORD_UP_MS)) { wordLastUp = Date.now(); setTimeout(() => cloudWorkUp(true), 400); }
    if (['darbs', 'parskats', 'parbaude'].includes(current) && !document.querySelector('#main :focus')) refresh();
  } catch (e) { console.error(e); wordState = 'kļūda: ' + e.message; }
  wordBusy = false; wordPaint();
}

/* --- vieta darbā → atlasa Word --- */
function wordQueries(q) {
  q = String(q || '').replace(/[…]/g, ' ').replace(/[\^*?<>]/g, ' ').replace(/\s+/g, ' ').trim();
  const w = q.split(' ');
  return [...new Set([q.slice(0, 200), w.slice(0, 12).join(' '), w.slice(0, 6).join(' '), w.slice(0, 3).join(' ')])].filter(x => x.length > 3);
}
let wordHL = null, wordHLTimer = null;
async function wordClearHL() {
  clearTimeout(wordHLTimer); const h = wordHL; wordHL = null; if (!h) return;
  try { await Word.run(h.rg, async ctx => { h.rg.font.highlightColor = h.prev; h.rg.untrack(); await ctx.sync(); }); } catch (e) { }
}
async function wordGoto(loc, quote) {
  if (!wordReady) return false;
  await wordClearHL();
  const tries = [...wordQueries(quote), ...(loc && !/^lapp|^\d/i.test(loc) ? wordQueries(loc) : [])];
  try {
    const ok = await Word.run(async ctx => {
      for (const q of tries) {
        const r = ctx.document.body.search(q, { matchCase: false, ignorePunct: true, ignoreSpace: true }); r.load('items'); await ctx.sync();
        if (r.items.length) {
          const rg = r.items[0]; rg.load('font/highlightColor'); await ctx.sync();
          const prev = rg.font.highlightColor;
          // iekrāso vietu dzeltenu (pēc brīža atjauno iepriekšējo) — atlasīts teksts vien ir slikti redzams
          if (prev !== '') { rg.font.highlightColor = 'Yellow'; rg.track(); wordHL = { rg, prev: prev || null }; }
          rg.select(); await ctx.sync();
          if (wordHL?.rg === rg) wordHLTimer = setTimeout(wordClearHL, 6000);
          return true;
        }
      }
      return false;
    });
    toast(ok ? 'Atrasts un atlasīts Word' : 'Šo vietu Word neatradu — varbūt teksts jau izlabots', ok ? 'ok' : 'err');
    return ok;
  } catch (e) { toast('Word: ' + e.message, 'err'); return false; }
}

/* --- teksts rīks ⇄ Word --- */
const mdPlain = t => String(t || '').replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1$2').replace(/^\s*[-*]\s+/gm, '– ').replace(/\n{3,}/g, '\n\n').trim();
async function wordInsert(plain, html, mode) {
  if (!wordReady) return false;
  try {
    await Word.run(async ctx => {
      const sel = ctx.document.getSelection(); sel.load('text'); await ctx.sync();
      const loc = mode === 'replace' ? 'Replace' : (sel.text ? 'After' : 'Replace');
      const r = html ? sel.insertHtml(html, loc) : sel.insertText(mdPlain(plain), loc);
      r.select('End'); await ctx.sync();
    });
    toast(mode === 'replace' ? 'Atlasītais teksts Word aizstāts' : 'Ielikts Word pie kursora', 'ok'); track('word_insert'); wordSchedule();
    return true;
  } catch (e) { toast('Word: ' + e.message, 'err'); return false; }
}
async function wordSelection() {
  return Word.run(async ctx => {
    let r = ctx.document.getSelection(); r.load('text'); await ctx.sync();
    if (!r.text.trim()) { const p = r.paragraphs.getFirst(); p.load('text'); await ctx.sync(); return p.text; }
    return r.text;
  });
}

/* --- statusa josla un pogas panelī --- */
function wordPaint() {
  if (!WORD_MODE) return;
  let b = $('#word-bar');
  if (!b) { b = document.createElement('div'); b.id = 'word-bar'; const m = $('#main'); m?.parentElement.insertBefore(b, m); }
  b.innerHTML = `<span class="wb-dot ${wordReady ? (wordBusy ? 'busy' : 'on') : ''}"></span><span class="wb-t"><b>Word</b> · ${esc(wordState)}</span>${(() => { const n = WORK?.acad ? wordIssues().filter(x => x.sev !== 'info').length : 0; return n ? `<button class="btn sm wb-iss" data-act="wordIssuesGo" title="Jālabo">${ico('alert')} ${n}</button>` : ''; })()}<button class="btn sm ghost" data-act="wordNow" title="Analizēt tagad">${ico('refresh')}</button><button class="btn sm" data-act="wordVersion" title="Saglabāt versiju">${ico('save')}<span class="wb-lbl"> Versija</span></button><button class="btn sm primary" data-act="wordFmtOpen" title="Sakārtot dokumenta formatējumu">${ico('pen')}<span> Formatēt</span></button>`;
}
// Word režīmā pie kopēšanas pogām — “Ielikt Word”; pie ievades laukiem — “Paņemt no Word”
let wordPutMode = null;
function wordDecorate(root = document) {
  if (!WORD_MODE) return;
  root.querySelectorAll('[data-act=copyPlain],[data-act=copyRef],[data-act=copyCite],[data-act=copyRefs]').forEach(b => {
    if (b.nextElementSibling?.dataset?.act === 'wordPut') return;
    const w = document.createElement('button'); w.className = 'btn sm primary'; w.dataset.act = 'wordPut'; w.title = 'Ielikt Word pie kursora';
    w.innerHTML = `${ico('download')} Word`; b.after(w);
    if (b.closest('.ai-out') && b.dataset.act === 'copyPlain') { const r = document.createElement('button'); r.className = 'btn sm'; r.dataset.act = 'wordPut'; r.dataset.mode = 'replace'; r.title = 'Aizstāt Word atlasīto tekstu'; r.textContent = 'Aizstāt atlasīto'; w.after(r); }
  });
  if (wordReady && !wordBound && !root.querySelector('#word-bind')) { const m = $('#main'); if (m) m.insertAdjacentHTML('afterbegin', wordBindHTML()); }
  if (current === 'darbs' && WORK?.acad && !root.querySelector('#word-issues')) { let first = $('#main .card:not(#word-bind)'); while (first && first.parentElement && first.parentElement.id !== 'main') first = first.parentElement; if (first) first.insertAdjacentHTML('beforebegin', wordIssuesHTML()); }
  if (current === 'darbs' && !root.querySelector('#word-fmt')) { let first = $('#main .card:not(#word-bind)'); while (first && first.parentElement && first.parentElement.id !== 'main') first = first.parentElement; if (first) first.insertAdjacentHTML('beforebegin', wordFmtHTML().replace('card span-12', 'card').replace('id="word-fmt"', 'id="word-fmt" style="margin-bottom:16px"')); }
  [['#ws-in', 'writeIn'], ['#notes-ta', 'notes']].forEach(([sel, k]) => {
    const ta = root.querySelector(sel); if (!ta || ta.previousElementSibling?.dataset?.act === 'wordTake') return;
    const b = document.createElement('button'); b.className = 'btn sm'; b.dataset.act = 'wordTake'; b.dataset.target = sel; b.style.margin = '8px 0 -2px';
    b.innerHTML = `${ico('upload')} Paņemt atlasīto no Word`; ta.before(b);
  });
}
if (WORD_MODE) new MutationObserver(() => wordDecorate()).observe(document.documentElement, { childList: true, subtree: true });

Object.assign(ACT_EXTRA, {
  wordNow() { wordLastSig = ''; wordRefresh(false); },
  wordVersion() { wordRefresh('force'); },
  async wordPut(el) {
    const src = el.previousElementSibling?.dataset?.act === 'wordPut' ? el.previousElementSibling.previousElementSibling : el.previousElementSibling;
    if (!src || !ACT[src.dataset.act]) return;
    wordPutMode = el.dataset.mode || 'insert';
    try { await ACT[src.dataset.act](src); } finally { setTimeout(() => wordPutMode = null, 50); }
  },
  async wordTake(el) {
    try {
      const t = (await wordSelection() || '').trim(); if (!t) return toast('Word nav atlasīts teksts', 'err');
      const ta = $(el.dataset.target); if (!ta) return;
      ta.value = ta.value.trim() ? ta.value.replace(/\s*$/, '\n\n') + t : t; ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus();
      toast('Paņemts no Word', 'ok');
    } catch (e) { toast('Word: ' + e.message, 'err'); }
  },
});

/* --- Google pieteikšanās Word iekšā: Office dialoglogs (uznirstošie logi Word nestrādā) --- */
function wordAuth() {
  return new Promise((resolve, reject) => {
    const u = new URL('word-auth.html', location.href);
    u.searchParams.set('cid', CFG.googleClientId); u.searchParams.set('scope', SCOPES);
    if (S.account?.email) u.searchParams.set('hint', S.account.email); else u.searchParams.set('pick', '1');
    Office.context.ui.displayDialogAsync(u.href, { height: 70, width: 35, promptBeforeOpen: false }, r => {
      if (r.status !== Office.AsyncResultStatus.Succeeded) return reject(new Error('Neizdevās atvērt Google logu (' + (r.error?.message || r.error?.code) + ')'));
      const d = r.value; let done = false;
      d.addEventHandler(Office.EventType.DialogMessageReceived, m => {
        done = true; try { d.close(); } catch (e) { }
        let x = null; try { x = JSON.parse(m.message); } catch (e) { }
        if (!x || x.error) return reject(new Error(x?.error === 'access_denied' ? 'Pieslēgšanās tika atcelta.' : 'Google: ' + (x?.error || 'nezināma kļūda')));
        if (!/drive\.appdata/.test(x.scope || '')) return reject(new Error('Netika atļauta piekļuve Google Drive. Mēģini vēlreiz un atstāj atzīmētas visas atļaujas.'));
        gTok = x.access_token; gExp = Date.now() + ((+x.expires_in || 3600) - 120) * 1000; resolve(gTok);
      });
      d.addEventHandler(Office.EventType.DialogEventReceived, () => { if (!done) reject(new Error('Google logs tika aizvērts. Mēģini vēlreiz.')); });
    });
  });
}

/* --- Formatējuma sakārtošana Word (jaunam vai nesakārtotam dokumentam) --- */
const FMT_DEF = { font: 'Times New Roman', size: 12, spacing: 1.5, indent: 1.27, align: 'Justified', h1: 14, h2: 12, h3: 12, h3: 12, introTop: 0, h1Caps: true, h1Center: true, body: true, heads: true, toc: true, breaks: true, pages: true };
const fmtCfg = () => ({ ...FMT_DEF, ...(S.settings.fmt || {}) });
const H1_WORDS = /^(ievads|saturs|anotācija|annotation|abstract|kopsavilkums|summary|secinājumi( un (priekšlikumi|ieteikumi))?|priekšlikumi|ieteikumi|izmantot(ā|ās|ie) (literatūra|literatūras saraksts|avoti|avotu saraksts)|literatūras saraksts|avotu saraksts|pielikumi|galvojums|apzīmējumu saraksts|terminu skaidrojums|tabulu saraksts|attēlu saraksts)$/i;
function headLevel(t) {
  t = t.trim(); if (!t || t.length > 140 || /[;:,]$/.test(t) || t.split(/\s+/).length > 18) return 0;
  const bare = t.replace(/\.$/, '');
  if (H1_WORDS.test(bare)) return 1;
  if (/^\d+\.\d+\.\d+\.?\s+\p{Lu}/u.test(t)) return 3;
  if (/^\d+\.\d+\.?\s+\p{Lu}/u.test(t)) return 2;
  if (/^\d+\.\s+\p{Lu}/u.test(t) && !/[.!?]$/.test(t)) return 1;
  return 0;
}
function wordFmtForm() {
  const c = fmtCfg(), ck = (k, l) => `<label class="row nowrap small"><input type="checkbox" data-fmt="${k}" ${c[k] ? 'checked' : ''}> ${l}</label>`;
  return `<div class="grid cols-2" style="gap:8px">
      <label class="f">Fonts<input data-fmtv="font" value="${esc(c.font)}"></label>
      <label class="f">Izmērs, pt<input data-fmtv="size" type="number" step="0.5" value="${c.size}"></label>
      <label class="f">Rindstarpa<input data-fmtv="spacing" type="number" step="0.1" value="${c.spacing}"></label>
      <label class="f">Pirmās rindas atkāpe, cm<input data-fmtv="indent" type="number" step="0.01" value="${c.indent}"></label>
      <label class="f">1. līmeņa virsraksts, pt<input data-fmtv="h1" type="number" step="1" value="${c.h1}"></label>
      <label class="f">2. līmeņa virsraksts, pt<input data-fmtv="h2" type="number" step="1" value="${c.h2}"></label>
      <label class="f">3. līmeņa virsraksts, pt<input data-fmtv="h3" type="number" step="1" value="${c.h3 || c.h2}"></label>
      <label class="f">Ievads: atkāpe no augšas, cm<input data-fmtv="introTop" type="number" step="0.5" value="${c.introTop || 0}"></label>
    </div>
    <div style="display:grid;gap:4px;margin-top:8px">${ck('body', 'Pamatteksts: fonts, izmērs, rindstarpa, atkāpe, abpusēja līdzināšana')}${ck('heads', 'Virsraksti: atpazīt (IEVADS, 1., 1.1. …) un piešķirt Word virsrakstu stilus')}${ck('h1Caps', '1. līmeņa virsraksti ar lielajiem burtiem un centrēti')}${ck('hCenter', 'Visi virsraksti centrēti')}${ck('h2Italic', '2. līmeņa virsraksti slīprakstā')}${ck('h3Italic', '3. līmeņa virsraksti slīprakstā')}${ck('breaks', 'Katra galvenā daļa (Anotācija, Saturs, Ievads, nodaļas, Secinājumi, Literatūra, Pielikumi) sākas jaunā lapā')}${ck('pages', 'Lappušu numuri apakšā centrā')}${ck('toc', 'Satura rādītājs aiz virsraksta SATURS (ja tā nav — pirms Ievada)')}</div>
    <p class="help" style="margin-top:8px">Pirms izmaiņām saglabājas versija. Word izmaiņas var atsaukt ar Ctrl+Z. Lapas malas: Layout → Margins (Izkārtojums → Piemales).</p>`;
}
function wordFmtHTML() {
  const c = fmtCfg();
  return `<section class="card span-12" id="word-fmt"><div class="card-head"><h2>${ico('pen')} Formatējums</h2></div>
    <p class="small">${esc(c.font)} ${c.size} pt · rindstarpa ${c.spacing} · atkāpe ${c.indent} cm · virsraksti ${c.h1}/${c.h2} pt${c.pages ? ' · lappušu numuri' : ''}</p>
    <button class="btn primary" data-act="wordFmtOpen" style="width:100%;margin-top:10px">${ico('pen')} Sakārtot dokumenta formatējumu</button>
    <p class="small" style="margin-top:12px"><b>Virsraksti</b> — ieliec kursoru rindā (vai iezīmē vairākas) un izvēlies:</p>
    <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm" data-act="wordHead" data-l="1">Virsraksts 1</button><button class="btn sm" data-act="wordHead" data-l="2">Virsraksts 2</button><button class="btn sm" data-act="wordHead" data-l="3">Virsraksts 3</button><button class="btn sm" data-act="wordHead" data-l="0">Pamatteksts</button></div>
    <button class="btn sm" data-act="wordFmtCopy" style="width:100%;margin-top:10px">${ico('file')} Atvērt kopiju ar Word stiliem un lapas malām</button>
  </section>`;
}
function fmtRead() {
  const c = { ...(S.settings.fmt || {}) };
  $$('[data-fmt]').forEach(i => c[i.dataset.fmt] = i.checked); c.h1Center = c.h1Caps ?? true;
  $$('[data-fmtv]').forEach(i => c[i.dataset.fmtv] = i.type === 'number' ? (i.value === '' ? FMT_DEF[i.dataset.fmtv] : +i.value) : i.value.trim() || FMT_DEF[i.dataset.fmtv]);
  S.settings.fmt = c; save(); return fmtCfg();
}
let fmtPlan = null;
async function wordFmtScan() {
  return Word.run(async ctx => {
    const ps = ctx.document.body.paragraphs; ps.load('items/text,items/styleBuiltIn,items/tableNestingLevel,items/isListItem'); await ctx.sync();
    return ps.items.map((p, i) => ({ i, t: p.text, st: p.styleBuiltIn, tbl: p.tableNestingLevel > 0, list: p.isListItem, lvl: (p.tableNestingLevel > 0 || p.isListItem) ? 0 : /^(saturs|anotācija|annotation|abstract|galvojums)\.?$/i.test(p.text.trim()) ? 'T' : (/^Heading([1-3])$/.exec(p.styleBuiltIn || '') ? +RegExp.$1 : headLevel(p.text)), had: /^Heading/.test(p.styleBuiltIn || '') }));
  });
}
// Satura rādītājs kā Word paša “Automatic Table”: satura vadīkla (Table of Contents), TOC lauks, stili TOC 1–3,
// punktu līnija līdz labajai malai un lappušu numuri. References → Update Table to atjaunina kā parasti.
const TOC_STYLES = c => { const f = esc(c.font), sz = (c.size || 12) * 2, sp = Math.round((c.spacing || 1.5) * 240);
  const st = (n, ind) => `<w:style w:type="paragraph" w:styleId="TOC${n}"><w:name w:val="toc ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="39"/><w:unhideWhenUsed/><w:pPr><w:spacing w:after="0" w:line="${sp}" w:lineRule="auto"/><w:ind w:left="${ind}" w:firstLine="0"/><w:jc w:val="left"/></w:pPr><w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/><w:sz w:val="${sz}"/></w:rPr></w:style>`;
  return `<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${st(1, 0)}${st(2, 240)}${st(3, 480)}</w:styles>`; };
const TOC_OOXML = (c, ents = []) => {
  const f = esc(c.font), rpr = `<w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/><w:noProof/></w:rPr>`;
  const ppr = l => `<w:pPr><w:pStyle w:val="TOC${Math.min(3, l)}"/></w:pPr>`;
  const begin = `<w:r>${rpr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rpr}<w:instrText xml:space="preserve"> TOC \\o "1-3" \\h \\z \\u </w:instrText></w:r><w:r>${rpr}<w:fldChar w:fldCharType="separate"/></w:r>`, end = `<w:r>${rpr}<w:fldChar w:fldCharType="end"/></w:r>`;
  const line = (x, i) => `<w:p>${ppr(x.lvl)}${i === 0 ? begin : ''}<w:r>${rpr}<w:t xml:space="preserve">${esc(x.text)}</w:t></w:r><w:r>${rpr}<w:ptab w:relativeTo="margin" w:alignment="right" w:leader="dot"/></w:r><w:r>${rpr}<w:t>${x.page || ''}</w:t></w:r>${i === ents.length - 1 ? end : ''}</w:p>`;
  const body = ents.length ? ents.map(line).join('')
    : `<w:p>${ppr(1)}${begin}<w:r>${rpr}<w:t>Nav virsrakstu (Heading 1–3). Pēc virsrakstu piešķiršanas: References → Update Table.</w:t></w:r>${end}</w:p>`;
  const sdt = `<w:sdt><w:sdtPr><w:docPartObj><w:docPartGallery w:val="Table of Contents"/><w:docPartUnique/></w:docPartObj></w:sdtPr><w:sdtContent>${body}</w:sdtContent></w:sdt>`;
  return `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage"><pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"><pkg:xmlData><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${sdt}</w:body></w:document></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/styles.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"><pkg:xmlData>${TOC_STYLES(c)}</pkg:xmlData></pkg:part></pkg:package>`;
};
/* Lappušu numuri saturam: Word dokumentu pārvērš PDF (tikai atmiņā), atrod, kurā lappusē sākas katrs virsraksts */
function wordPdfBytes() {
  return new Promise((res, rej) => Office.context.document.getFileAsync(Office.FileType.Pdf, { sliceSize: 4194304 }, r => {
    if (r.status !== Office.AsyncResultStatus.Succeeded) return rej(new Error(r.error?.message || 'PDF nav pieejams'));
    const f = r.value, n = f.sliceCount, parts = []; let i = 0;
    const next = () => f.getSliceAsync(i, s => { if (s.status !== Office.AsyncResultStatus.Succeeded) { f.closeAsync(); return rej(new Error('kļūda')); } parts.push(new Uint8Array(s.value.data)); if (++i < n) next(); else { f.closeAsync(); const t = parts.reduce((a, p) => a + p.length, 0), u = new Uint8Array(t); let o = 0; parts.forEach(p => { u.set(p, o); o += p.length; }); res(u); } });
    next();
  }));
}
async function tocPageNumbers(ents) {
  await ensurePdfjs();
  const pdf = await pdfjsLib.getDocument({ data: await wordPdfBytes() }).promise, nrm = s => String(s).toUpperCase().replace(/\s+/g, ' ').trim();
  const pages = []; for (let i = 1; i <= pdf.numPages; i++) { const tc = await (await pdf.getPage(i)).getTextContent(); let s = ''; tc.items.forEach(it => { s += it.str + (it.hasEOL ? '\n' : ' '); }); pages.push(s.split('\n').map(nrm).filter(Boolean)); }
  // satura lappuse(s): tur virsraksti ir rindās ar punktu līniju — tās neskaita
  let from = 0; const out = [];
  for (const x of ents) {
    const want = nrm(x.text); let found = 0;
    for (let p = from; p < pages.length; p++) if (pages[p].some(l => l === want)) { found = p + 1; break; } // satura rindās aiz virsraksta ir punkti un numurs — tās nesakrīt
    out.push(found || ''); if (found) from = found - 1;
  }
  return out;
}
// Lappušu numurs kājenē centrā. hideUpTo > 0 — pirmajās N lappusēs (titullapa, saturs) numuru nerāda: { IF { PAGE } > N "{ PAGE }" "" }
const PAGE_OOXML = (c, hideUpTo = 0) => {
  const f = esc(c.font), rpr = `<w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/><w:color w:val="000000"/><w:sz w:val="${c.size * 2}"/></w:rPr>`;
  const r = x => `<w:r>${rpr}${x}</w:r>`, fb = r('<w:fldChar w:fldCharType="begin"/>'), fs = r('<w:fldChar w:fldCharType="separate"/>'), fe = r('<w:fldChar w:fldCharType="end"/>'), it = t => r(`<w:instrText xml:space="preserve">${t}</w:instrText>`);
  const page = fb + it(' PAGE ') + fs + r('<w:t>2</w:t>') + fe;
  const inner = hideUpTo > 0 ? fb + it(' IF ') + page + it(` > ${hideUpTo} "`) + page + it('" "" ') + fs + r('<w:t></w:t>') + fe : page;
  return `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage"><pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"><pkg:xmlData><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:pPr><w:ind w:left="0" w:firstLine="0"/><w:jc w:val="center"/></w:pPr>${inner}</w:p></w:body></w:document></pkg:xmlData></pkg:part></pkg:package>`;
};
/* Kājene: visas kājenes (arī “pirmā lappuse”/“pāra lappuses”, ja dokumentā tādas ieslēgtas) ar numuru centrā */
async function setPageNumbers(ctx, c, hideUpTo) {
  const sec = ctx.document.sections.getFirst();
  for (const kind of ['Primary', 'FirstPage', 'EvenPages']) {
    const ft = sec.getFooter(kind); ft.clear(); ft.insertOoxml(PAGE_OOXML(c, hideUpTo), 'Replace'); await ctx.sync();
    const ps = ft.paragraphs; ps.load('items'); await ctx.sync();
    ps.items.forEach(p => { p.alignment = 'Centered'; p.firstLineIndent = 0; p.leftIndent = 0; p.font.name = c.font; p.font.size = c.size; p.font.color = '#000000'; });
    await ctx.sync();
  }
}
const HSTYLE = { 1: ['Heading1', 'heading1'], 2: ['Heading2', 'heading2'], 3: ['Heading3', 'heading3'] };
// Virsraksta izskats pēc prasībām (viena vieta — formatēšanai, pogām un Word stiliem)
const hSpec = (c, lvl) => { const top = lvl === 1 || lvl === 'T';
  return { size: top ? c.h1 : lvl === 2 ? c.h2 : (c.h3 || c.h2), italic: lvl === 2 ? !!c.h2Italic : lvl === 3 ? !!c.h3Italic : false, caps: top && !!c.h1Caps,
    center: (top && (c.h1Caps || c.h1Center)) || !!c.hCenter, before: c.hBefore ?? (top ? 0 : 12), after: c.hAfter ?? (top ? 24 : 12) }; };
function fmtHeadPara(p, lvl, c) {
  const s = hSpec(c, lvl), f = p.font;
  f.name = c.font; f.size = s.size; f.bold = true; f.italic = s.italic; f.color = '#000000'; if (s.caps) f.allCaps = true;
  p.firstLineIndent = 0; p.leftIndent = 0; p.lineSpacing = c.spacing * c.size * 1.15; p.spaceBefore = s.before; p.spaceAfter = s.after;
  p.alignment = s.center ? 'Centered' : 'Left';
}
/* --- Word stili (Normal, Heading 1–3, TOC) pēc prasībām --- */
async function wordStylesInPlace(ctx, c) {
  const set = (st, fn) => { if (!st.isNullObject) fn(st); };
  const N = ctx.document.getStyles().getByNameOrNullObject('Normal'), Hs = [1, 2, 3].map(l => ctx.document.getStyles().getByNameOrNullObject('Heading ' + l));
  N.load('isNullObject'); Hs.forEach(h => h.load('isNullObject')); await ctx.sync();
  set(N, st => { st.font.name = c.font; st.font.size = c.size; const pf = st.paragraphFormat; pf.alignment = 'Justified'; pf.firstLineIndent = c.indent * 28.3465; pf.lineSpacing = c.spacing * c.size * 1.15; pf.spaceAfter = 0; pf.spaceBefore = 0; });
  Hs.forEach((h, k) => set(h, st => { const s = hSpec(c, k + 1); st.font.name = c.font; st.font.size = s.size; st.font.bold = true; st.font.italic = s.italic; st.font.color = '#000000'; st.font.allCaps = s.caps;
    const pf = st.paragraphFormat; pf.alignment = s.center ? 'Centered' : 'Left'; pf.firstLineIndent = 0; pf.leftIndent = 0; pf.spaceBefore = s.before; pf.spaceAfter = s.after; pf.keepWithNext = true; }));
  await ctx.sync();
}
// styles.xml un document.xml pārveidošana (pilnīgi noformētai kopijai)
function restyleXml(styles, doc, c) {
  const f = esc(c.font), tw = x => Math.round(x * 20), fonts = `<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}" w:eastAsia="${f}"/>`;
  const put = (id, name, xml) => {
    const re = new RegExp(`<w:style\\b[^>]*w:styleId="${id}"[^>]*>[\\s\\S]*?</w:style>`), re2 = new RegExp(`<w:style\\b[^>]*>(?:(?!</w:style>)[\\s\\S])*?<w:name w:val="${name}"/>[\\s\\S]*?</w:style>`, 'i');
    const m = styles.match(re) || styles.match(re2); const realId = m ? (/w:styleId="([^"]+)"/.exec(m[0]) || [, id])[1] : id;
    const nx = xml.replace(`w:styleId="${id}"`, `w:styleId="${realId}"`);
    styles = m ? styles.replace(m[0], nx) : styles.replace('</w:styles>', nx + '</w:styles>');
  };
  const sp = Math.round(c.spacing * 240);
  put('Normal', 'Normal', `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="0" w:after="0" w:line="${sp}" w:lineRule="auto"/><w:ind w:firstLine="${Math.round(c.indent * 567)}"/><w:jc w:val="both"/></w:pPr><w:rPr>${fonts}<w:sz w:val="${c.size * 2}"/><w:szCs w:val="${c.size * 2}"/></w:rPr></w:style>`);
  [1, 2, 3].forEach(l => { const s = hSpec(c, l);
    put('Heading' + l, 'heading ' + l, `<w:style w:type="paragraph" w:styleId="Heading${l}"><w:name w:val="heading ${l}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${tw(s.before)}" w:after="${tw(s.after)}" w:line="${sp}" w:lineRule="auto"/><w:ind w:left="0" w:firstLine="0"/><w:jc w:val="${s.center ? 'center' : 'left'}"/><w:outlineLvl w:val="${l - 1}"/></w:pPr><w:rPr>${fonts}<w:b/><w:bCs/>${s.italic ? '<w:i/><w:iCs/>' : ''}${s.caps ? '<w:caps/>' : ''}<w:color w:val="000000"/><w:sz w:val="${s.size * 2}"/><w:szCs w:val="${s.size * 2}"/></w:rPr></w:style>`); });
  (TOC_STYLES(c).match(/<w:style\b[\s\S]*?<\/w:style>/g) || []).forEach((x, k) => put('TOC' + (k + 1), 'toc ' + (k + 1), x));
  // tēmas virsrakstu fonts un krāsa saistītajos rakstzīmju stilos (Heading1Char…)
  styles = styles.replace(/(<w:style w:type="character"[^>]*w:styleId="Heading[1-3]Char"[^>]*>[\s\S]*?<w:rPr>)([\s\S]*?)(<\/w:rPr>)/g, (m, a, r, z) => a + r.replace(/<w:rFonts[^>]*\/>/, fonts).replace(/<w:color[^>]*\/>/, '<w:color w:val="000000"/>') + z);
  const m = [c.mTop, c.mBottom, c.mLeft, c.mRight];
  if (m.some(x => x)) doc = doc.replace(/<w:pgMar\b[^>]*\/>/g, g => { ['top', 'bottom', 'left', 'right'].forEach((k, i) => { if (m[i]) g = g.replace(new RegExp(`w:${k}="-?\\d+"`), `w:${k}="${Math.round(m[i] * 567)}"`); }); return g; });
  return { styles, doc };
}
/* Word 2021: stilu definīcijas var ienest ar OOXML, ja dokumentā Heading stils vēl nav lietots. Pēc tam pārbauda, vai izdevās. */
async function wordStylesImport(ctx, c) {
  const st = restyleXml('<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"></w:styles>', '', c).styles.replace(/<w:style w:type="paragraph" w:default="1" w:styleId="Normal">[\s\S]*?<\/w:style>/, '');
  const paras = [1, 2, 3].map(l => `<w:p><w:pPr><w:pStyle w:val="Heading${l}"/></w:pPr><w:r><w:t>wv</w:t></w:r></w:p>`).join('') + [1, 2, 3].map(l => `<w:p><w:pPr><w:pStyle w:val="TOC${l}"/></w:pPr><w:r><w:t>wv</w:t></w:r></w:p>`).join('');
  const pkg = `<pkg:package xmlns:pkg="http://schemas.microsoft.com/office/2006/xmlPackage"><pkg:part pkg:name="/_rels/.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/_rels/document.xml.rels" pkg:contentType="application/vnd.openxmlformats-package.relationships+xml"><pkg:xmlData><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/document.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"><pkg:xmlData><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras}</w:body></w:document></pkg:xmlData></pkg:part><pkg:part pkg:name="/word/styles.xml" pkg:contentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"><pkg:xmlData>${st}</pkg:xmlData></pkg:part></pkg:package>`;
  const body = ctx.document.body, cnt = body.paragraphs; cnt.load('items'); await ctx.sync(); const before = cnt.items.length;
  body.insertParagraph('', 'Start').insertOoxml(pkg, 'Replace'); await ctx.sync();
  const ps = body.paragraphs; ps.load('items/text'); await ctx.sync();
  const extra = ps.items.length - before; for (let i = Math.max(0, extra) - 1; i >= 0; i--) if (/^(wv)?$/.test(ps.items[i].text.trim())) ps.items[i].delete();
  await ctx.sync();
}
// Vai Heading 1 stils dokumentā jau ir pēc prasībām (fonts, melns)?
async function wordStylesOk(ctx, c) {
  const ps = ctx.document.body.paragraphs; ps.load('items/styleBuiltIn'); await ctx.sync();
  const h = ps.items.find(p => p.styleBuiltIn === 'Heading1'); if (!h) return true;
  const ox = h.getOoxml(); await ctx.sync();
  const m = /<w:style\b[^>]*w:styleId="Heading1"[^>]*>([\s\S]*?)<\/w:style>/.exec(ox.value || ''); if (!m) return false;
  const font = (/<w:rFonts\b[^>]*w:ascii="([^"]+)"/.exec(m[1]) || [])[1], col = (/<w:color\b[^>]*w:val="([^"]+)"/.exec(m[1]) || [])[1], theme = /<w:color\b[^>]*w:themeColor/.test(m[1]) || /<w:rFonts\b[^>]*w:asciiTheme/.test(m[1]);
  return !theme && font === c.font && (!col || /^(000000|auto)$/i.test(col));
}
/* ZIP: visi faili ārā / atpakaļ (bez bibliotēkām) */
async function zipReadAll(buf) {
  const u8 = new Uint8Array(buf), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('nav derīgs .docx');
  let p = dv.getUint32(e + 16, true); const n = dv.getUint16(e + 10, true), out = [];
  for (let k = 0; k < n; k++) {
    const method = dv.getUint16(p + 10, true), cs = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)), st = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true); let data = u8.slice(st, st + cs);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if (!name.endsWith('/')) out.push({ name, data }); p += 46 + nl + xl + cl;
  }
  return out;
}
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = CRC_T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipWriteAll(files) {
  const enc = new TextEncoder(), loc = [], cen = []; let off = 0;
  files.forEach(f => { const nm = enc.encode(f.name), crc = crc32(f.data), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [14, crc, 4], [18, f.data.length, 4], [22, f.data.length, 4], [26, nm.length, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [16, crc, 4], [20, f.data.length, 4], [24, f.data.length, 4], [28, nm.length, 2], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true));
    loc.push(new Uint8Array(h.buffer), nm, f.data); cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + f.data.length; });
  const cs = cen.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...loc, ...cen, new Uint8Array(e.buffer)]);
}
/* Dziļa pārveide: dokuments tiek pārrakstīts pēc prasībām — tiešais formatējums noņemts, virsrakstiem Heading stili, jauns saturs, kājene, malas.
   heads: Map(normalizēts teksts → 1|2|3|'T'). Tabulas, attēli, saraksti, treknraksts/slīpraksts paliek. */
const normT = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
function deepRestyleXml(doc, c, heads) {
  const bm = /<w:body>([\s\S]*)<\/w:body>/.exec(doc); if (!bm) return doc;
  let body = bm[1]; const keep = []; const hold = x => { keep.push(x); return `\u0001${keep.length - 1}\u0001`; };
  const sectM = /<w:sectPr\b[\s\S]*<\/w:sectPr>\s*$/.exec(body); let sect = ''; if (sectM) { sect = sectM[0]; body = body.slice(0, sectM.index); }
  // vecais saturs (satura vadīkla vai TOC lauks) → marķieris
  let tocMark = false;
  body = body.replace(/<w:sdt>(?:(?!<w:sdt>)[\s\S])*?<w:docPartGallery w:val="Table of Contents"\/>[\s\S]*?<\/w:sdtContent>\s*<\/w:sdt>/, () => { tocMark = true; return '\u0002'; });
  if (!tocMark) { const ps = body.match(/<w:p\b[\s\S]*?<\/w:p>/g) || []; const a = ps.findIndex(p => /<w:instrText[^>]*>\s*TOC\b/.test(p));
    if (a >= 0) { let b = a; while (b < ps.length && !/w:fldCharType="end"/.test(ps[b])) b++; const s = body.indexOf(ps[a]), e = body.indexOf(ps[Math.min(b, ps.length - 1)], s) + ps[Math.min(b, ps.length - 1)].length; body = body.slice(0, s) + '\u0002' + body.slice(e); tocMark = true; } }
  body = body.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/g, t => hold(t.replace(/<w:rFonts\b[^>]*\/>/g, `<w:rFonts w:ascii="${esc(c.font)}" w:hAnsi="${esc(c.font)}" w:cs="${esc(c.font)}"/>`)));
  const txt = p => (p.match(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('');
  const cleanRuns = (p, all) => p.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/g, (m, r) => { r = r.replace(/<w:rFonts\b[^>]*\/>|<w:sz\b[^>]*\/>|<w:szCs\b[^>]*\/>|<w:color\b[^>]*\/>|<w:highlight\b[^>]*\/>|<w:caps\b[^>]*\/>|<w:smallCaps\b[^>]*\/>/g, ''); if (all) r = r.replace(/<w:b\b[^>]*\/>|<w:bCs\b[^>]*\/>|<w:i\b[^>]*\/>|<w:iCs\b[^>]*\/>|<w:u\b[^>]*\/>/g, ''); return r.trim() ? `<w:rPr>${r}</w:rPr>` : ''; });
  const items = []; body.replace(/<w:p\b[\s\S]*?<\/w:p>|\u0001\d+\u0001|\u0002/g, m => { items.push(m); return m; });
  // posmi starp elementiem (piem. sdt, bookmark) saglabājas
  const parts = body.split(/(<w:p\b[\s\S]*?<\/w:p>|\u0001\d+\u0001|\u0002)/);
  let started = false, firstH = true; const out = [];
  const kind = p => { const t = normT(txt(p)); if (/^(saturs|anotācija|annotation|abstract|galvojums)$/.test(t) && heads.has(t)) return 'T'; if (heads.has(t)) return heads.get(t); return 0; };
  for (let i = 0; i < parts.length; i++) {
    let p = parts[i]; if (!p) continue;
    if (!/^<w:p\b/.test(p)) { out.push(p); continue; }
    const t = txt(p).trim(), lvl = kind(p);
    if (!started && (lvl || /^saturs$/i.test(t))) started = true;
    if (!started) { p = cleanRuns(p, false); if (t && !/<w:jc\b/.test(p)) { const jc = /^darba vadītāj|^vadītāj|^konsultant|^recenzent/i.test(t) ? 'right' : 'center'; p = /<w:pPr>/.test(p) ? p.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (m, r) => { const k = r.search(/<w:(?:textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)\b/); const j = `<w:jc w:val="${jc}"/>`; return '<w:pPr>' + (k < 0 ? r + j : r.slice(0, k) + j + r.slice(k)) + '</w:pPr>'; }) : p.replace(/^<w:p\b([^>]*)>/, `<w:p$1><w:pPr><w:jc w:val="${jc}"/></w:pPr>`); } if (!/<w:ind\b/.test(p)) p = /<w:pPr>/.test(p) ? p.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (m, r) => { const k = r.search(/<w:(?:contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)\b/); return '<w:pPr>' + (k < 0 ? r + '<w:ind w:firstLine="0"/>' : r.slice(0, k) + '<w:ind w:firstLine="0"/>' + r.slice(k)) + '</w:pPr>'; }) : p.replace(/^<w:p\b([^>]*)>/, '<w:p$1><w:pPr><w:ind w:firstLine="0"/></w:pPr>'); out.push(p); continue; }
    // tukša rindkopa tikai ar lappuses pārtraukumu pirms nodaļas — nodaļai pašai būs “jaunā lapā”
    if (!t && /<w:br [^>]*w:type="page"/.test(p) && !/<w:drawing|<w:pict|<w:object/.test(p) && c.breaks !== false) { const nx = parts.slice(i + 1).find(x => /^<w:p\b/.test(x) && txt(x).trim()); if (nx && (kind(nx) === 1 || kind(nx) === 'T' || /^saturs$/i.test(txt(nx).trim()))) continue; }
    if (lvl || /^saturs$/i.test(t)) {
      const L = lvl === 'T' || !lvl ? 1 : lvl, s = hSpec(c, L), brk = (L === 1) && c.breaks !== false && out.some(x => /<w:t[ >]/.test(x)); firstH = false;
      const runs = (p.match(/<w:r\b[\s\S]*?<\/w:r>/g) || []).filter(r => !/<w:br [^>]*w:type="page"/.test(r) || /<w:t\b/.test(r)).map(r => r.replace(/<w:rPr>[\s\S]*?<\/w:rPr>/, '').replace(/<w:br [^>]*w:type="page"[^>]*\/>/g, '')).join('');
      const bk = (p.match(/<w:bookmark(?:Start|End)\b[^>]*\/>/g) || []).join('');
      if (lvl && lvl !== 'T') out.push(`<w:p><w:pPr><w:pStyle w:val="Heading${L}"/>${brk ? '<w:pageBreakBefore/>' : ''}</w:pPr>${bk}${runs}</w:p>`);
      else out.push(`<w:p><w:pPr><w:keepNext/>${brk ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="${Math.round(s.after * 20)}"/><w:ind w:firstLine="0"/><w:jc w:val="${s.center ? 'center' : 'left'}"/></w:pPr>${bk}${runs.replace(/<w:r(\s[^>]*)?>/g, (m, at) => `<w:r${at || ''}><w:rPr><w:b/><w:bCs/>${c.h1Caps ? '<w:caps/>' : ''}<w:sz w:val="${c.h1 * 2}"/><w:szCs w:val="${c.h1 * 2}"/></w:rPr>`)}</w:p>`);
      continue;
    }
    // pamatteksts
    const pic = /<w:drawing|<w:pict|<w:object/.test(p), cap = /^\d+(\.\d+)*\.?\s*(att\.|attēls|tabula|tab\.)/i.test(t), list = /<w:numPr>/.test(p);
    p = p.replace(/<w:pPr>([\s\S]*?)<\/w:pPr>/, (m, r) => {
      const st = /<w:pStyle w:val="([^"]+)"/.exec(r)?.[1] || '';
      r = r.replace(/<w:spacing\b[^>]*\/>/g, '');
      if (!list) r = r.replace(/<w:ind\b[^>]*\/>/g, '');
      if (!pic && !cap) r = r.replace(/<w:jc\b[^>]*\/>/g, '');
      if (/^(Heading|Title|Subtitle|Normal|BodyText|PlainText|NoSpacing)/i.test(st)) r = r.replace(/<w:pStyle\b[^>]*\/>/, '');
      r = r.replace(/<w:rPr>[\s\S]*?<\/w:rPr>/, '');
      return r.trim() ? `<w:pPr>${r}</w:pPr>` : '';
    });
    out.push(cleanRuns(p, false));
  }
  body = out.join('');
  // jaunais saturs
  if (c.toc !== false) {
    const ents = []; (body.match(/<w:p><w:pPr><w:pStyle w:val="Heading([123])"\/>[\s\S]*?<\/w:p>/g) || []).forEach(p => { const L = +/Heading([123])/.exec(p)[1]; const t = txt(p).trim(); if (t) ents.push({ text: L === 1 && c.h1Caps ? t.toUpperCase() : t, lvl: L }); });
    const sdt = (/<w:sdt>[\s\S]*<\/w:sdt>/.exec(TOC_OOXML(c, ents)) || [''])[0];
    if (body.includes('\u0002')) body = body.replace('\u0002', sdt);
    else { const sat = /<w:p>(?:(?!<\/w:p>)[\s\S])*?<w:t(?:\s[^>]*)?>\s*SATURS\s*<\/w:t>[\s\S]*?<\/w:p>/i.exec(body);
      if (sat) body = body.replace(sat[0], sat[0] + sdt);
      else { const h = body.indexOf('<w:p><w:pPr><w:pStyle w:val="Heading1"/>'); if (h >= 0) body = body.slice(0, h) + `<w:p><w:pPr><w:pageBreakBefore/><w:spacing w:before="0" w:after="${Math.round(hSpec(c, 1).after * 20)}"/><w:ind w:firstLine="0"/><w:jc w:val="${hSpec(c, 1).center ? 'center' : 'left'}"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="${c.h1 * 2}"/></w:rPr><w:t>SATURS</w:t></w:r></w:p>` + sdt + body.slice(h); }
    }
  }
  body = body.replace(/\u0002/g, '').replace(/\u0001(\d+)\u0001/g, (m, k) => keep[+k]);
  return doc.slice(0, bm.index) + '<w:body>' + body + sect + '</w:body>' + doc.slice(bm.index + bm[0].length);
}
// Jauns, pilnībā pārrakstīts dokuments no atvērtā (Word 2021 nevar pārtaisīt stilus atvērtā dokumentā)
async function wordRebuiltCopy(c, heads) {
  const files = await zipReadAll(await (await wordFile()).arrayBuffer()), get = n => files.find(f => f.name === n), td = new TextDecoder(), te = new TextEncoder();
  const S = get('word/styles.xml'), D = get('word/document.xml'); if (!S || !D) throw new Error('dokumentā nav stilu');
  let doc = deepRestyleXml(td.decode(D.data), c, heads);
  const r = restyleXml(td.decode(S.data), doc, c); S.data = te.encode(r.styles); D.data = te.encode(r.doc);
  const hide = c.tocNoNum ? 2 : c.titleNoNum ? 1 : 0, foot = /<w:body>([\s\S]*)<\/w:body>/.exec(PAGE_OOXML(c, hide))[1];
  if (c.pages !== false && !files.some(f => /^word\/footer\d*\.xml$/.test(f.name))) {
    // dokumentā nav kājenes — pievieno
    files.push({ name: 'word/footer1.xml', data: te.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"></w:ftr>') });
    const rl = get('word/_rels/document.xml.rels'), ct = get('[Content_Types].xml');
    rl.data = te.encode(td.decode(rl.data).replace('</Relationships>', '<Relationship Id="rIdWvF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>'));
    ct.data = te.encode(td.decode(ct.data).replace('</Types>', '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>'));
    let dx = td.decode(D.data); if (!/xmlns:r=/.test(dx.slice(0, 2000))) dx = dx.replace('<w:document ', '<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
    D.data = te.encode(dx.replace(/<w:sectPr\b([^>]*)>/g, '<w:sectPr$1><w:footerReference w:type="default" r:id="rIdWvF"/>'));
  }
  if (c.pages !== false) files.filter(f => /^word\/footer\d*\.xml$/.test(f.name)).forEach(f => { const x = td.decode(f.data); f.data = te.encode(x.replace(/(<w:ftr\b[^>]*>)[\s\S]*(<\/w:ftr>)/, `$1${foot}$2`)); });
  const st = get('word/settings.xml'); if (st && c.toc !== false) { let x = td.decode(st.data); if (!/<w:updateFields\b/.test(x)) { const k = x.search(/<w:hdrShapeDefaults\b|<w:footnotePr\b|<w:endnotePr\b|<w:compat\b|<w:docVars\b|<w:rsids\b|<m:mathPr\b|<w:attachedSchema\b|<w:themeFontLang\b|<w:clrSchemeMapping\b|<w:doNotIncludeSubdocsInStats\b|<w:doNotAutoCompressPictures\b|<w:forceUpgrade\b|<w:captions\b|<w:readModeInkLockDown\b|<w:smartTagType\b|<sl:schemaLibrary\b|<w:shapeDefaults\b|<w:doNotEmbedSmartTags\b|<w:decimalSymbol\b|<w:listSeparator\b|<w14:|<w15:|<\/w:settings>/); x = x.slice(0, k) + '<w:updateFields w:val="true"/>' + x.slice(k); } st.data = te.encode(x); }
  await wordOpenDocx(zipWriteAll(files));
}
// Pilnīgi noformēta kopija: Word stili + lapas malas; atveras jaunā Word logā (Word 2021 neļauj papildinājumam mainīt stilus atvērtā dokumentā)
async function wordStyledCopy(c) {
  const files = await zipReadAll(await (await wordFile()).arrayBuffer()), get = n => files.find(f => f.name === n), td = new TextDecoder(), te = new TextEncoder();
  const S = get('word/styles.xml'), D = get('word/document.xml'); if (!S || !D) throw new Error('dokumentā nav stilu');
  const r = restyleXml(td.decode(S.data), td.decode(D.data), c); S.data = te.encode(r.styles); D.data = te.encode(r.doc);
  const u = new Uint8Array(await zipWriteAll(files).arrayBuffer()); let b = ''; for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  await Word.run(async ctx => { ctx.application.createDocument(btoa(b)).open(); await ctx.sync(); });
}
// heads: [{i, lvl}] — lvl 1–3 = Word virsraksts (iekļauts saturā), 'T' = virsraksts bez numura (Anotācija, Saturs — saturā neiekļauj)
async function wordFmtApply(c, heads) {
  const pt = cm => cm * 28.3465, ls = c.spacing * c.size * 1.15, done = [], fail = [];
  const step = async (name, fn) => { try { await fn(); done.push(name); } catch (e) { console.warn(name, e); fail.push(name + ' (' + (e.code || e.message) + ')'); } };
  let tocRange = null, tocEnts = [], firstMain = 0, stylesOk = false;
  await Word.run(async ctx => {
    // Word 2021: stilu definīcijas var ienest tikai, ja Heading stili dokumentā vēl nav lietoti. Dara pirms rindkopu nolasīšanas, lai saraksts paliek derīgs.
    if (c.heads && !Office.context.requirements.isSetSupported('WordApi', '1.5')) try {
      const p0 = ctx.document.body.paragraphs; p0.load('items/styleBuiltIn'); await ctx.sync();
      if (!p0.items.some(p => /^Heading/.test(p.styleBuiltIn || ''))) { await wordStylesImport(ctx, c); done.push('Word stilu ienešana'); }
    } catch (e) { console.warn('stilu ienešana', e); }
    const ps = ctx.document.body.paragraphs; ps.load('items/text,items/tableNestingLevel,items/isListItem,items/styleBuiltIn'); await ctx.sync();
    const P = ps.items, hm = new Map(heads.map(h => [h.i, h.lvl]));
    const H = heads.map(h => ({ ...h, p: P[h.i] })).filter(h => h.p);
    if (c.body) await step('pamatteksts', async () => {
      P.forEach((p, i) => {
        if (hm.has(i) || !p.text.trim() || /^Heading|^Title|^Caption|^Toc/i.test(p.styleBuiltIn || '')) return;
        p.font.name = c.font; p.font.size = c.size; p.lineSpacing = ls; p.spaceAfter = 0; p.spaceBefore = 0;
        if (p.tableNestingLevel > 0) return;
        p.alignment = 'Justified'; if (!p.isListItem) p.firstLineIndent = pt(c.indent);
      });
      await ctx.sync();
    });
    if (c.heads) {
      await step('virsrakstu stili (Heading 1/2/3)', async () => {
        H.forEach(h => { if (h.lvl === 'T') { h.p.styleBuiltIn = 'Normal'; return; } h.p.styleBuiltIn = HSTYLE[h.lvl][0]; });
        await ctx.sync();
      });
      await step('virsrakstu noformējums', async () => {
        H.forEach(h => { fmtHeadPara(h.p, h.lvl, c); if (c.introTop && /^ievads$/i.test(h.p.text.trim())) h.p.spaceBefore = c.introTop * 28.3465; });
        await ctx.sync();
      });
    }
    if (c.toc) await step('satura rādītājs', async () => {
      const sat = H.find(h => h.lvl === 'T' && /^saturs$/i.test(h.p.text.trim()));
      let at;
      if (sat) {
        // aizstāj vecās rindas starp “SATURS” un nākamo virsrakstu
        const k = P.indexOf(sat.p), nextH = H.filter(h => P.indexOf(h.p) > k).map(h => P.indexOf(h.p)).sort((a, b) => a - b)[0] ?? k + 1;
        for (let q = nextH - 1; q > k + 1; q--) if (!/\f/.test(P[q].text)) P[q].delete();
        at = (nextH > k + 1 && !/\f/.test(P[k + 1].text)) ? P[k + 1] : sat.p.insertParagraph('', 'After');
        if (at === P[k + 1]) at.insertText('', 'Replace');
      } else {
        const first = H.find(h => h.lvl === 1)?.p || P[0];
        const t = first.insertParagraph('SATURS', 'Before'); t.styleBuiltIn = 'Normal'; t.alignment = 'Centered'; t.firstLineIndent = 0; t.font.bold = true; t.font.size = c.h1; t.font.name = c.font; t.spaceAfter = 24;
        if (c.breaks) t.insertBreak('Page', 'Before');
        at = first.insertParagraph('', 'Before');
      }
      at.styleBuiltIn = 'Normal'; at.firstLineIndent = 0; at.alignment = 'Left';
      await ctx.sync();
      const NOT = /^(saturs|anotācija|annotation|abstract|kopsavilkums|summary)$/i;
      tocEnts = H.filter(h => (h.lvl === 1 || h.lvl === 2 || h.lvl === 3 || h.lvl === 'T') && !NOT.test(h.p.text.trim())).map(h => ({ text: h.p.text.trim(), lvl: h.lvl === 'T' ? 1 : h.lvl }));
      tocRange = at.insertOoxml(TOC_OOXML(c, H.filter(h => (h.lvl === 1 || h.lvl === 2 || h.lvl === 3 || h.lvl === 'T') && !NOT.test(h.p.text.trim())).map(h => ({ text: h.p.text.trim(), lvl: h.lvl === 'T' ? 1 : h.lvl }))), 'Replace'); await ctx.sync();
    });
    if (c.breaks && c.heads) await step('jaunas lapas', async () => {
      const tops = H.filter(h => (h.lvl === 1 || h.lvl === 'T') && P.indexOf(h.p) > 0);
      const prev = tops.map(h => { const q = h.p.getPreviousOrNullObject ? h.p.getPreviousOrNullObject() : P[P.indexOf(h.p) - 1]; return [h.p.getOoxml(), q.getOoxml ? q.getOoxml() : null, q]; });
      await ctx.sync();
      tops.forEach((h, k) => {
        const own = prev[k][0].value || '', pv = prev[k][1]?.value || '';
        const has = /<w:br [^>]*w:type="page"|<w:pageBreakBefore(?! w:val="(0|false)")/.test(own) || /<w:br [^>]*w:type="page"[^>]*\/>(?:(?!<w:t[ >]).)*<\/w:p>\s*<\/w:body>/s.test(pv) || (/<w:br [^>]*w:type="page"/.test(pv) && !/<w:t[ >][^<]*\S[^<]*<\/w:t>/.test(pv.split(/w:type="page"/).pop()));
        if (!has) h.p.insertBreak('Page', 'Before');
      });
      await ctx.sync();
    });
    if (c.toc && tocRange && tocEnts.length) await step('satura lappuses', async () => {
      const nums = await tocPageNumbers(tocEnts); if (!nums.some(Boolean)) throw new Error('lappuses neatrada');
      tocRange.insertOoxml(TOC_OOXML(c, tocEnts.map((x, i) => ({ ...x, page: nums[i] }))), 'Replace'); await ctx.sync();
      if (c.tocNoNum && nums[0]) firstMain = nums[0];
    });
    if (Office.context.requirements.isSetSupported('WordApi', '1.5')) await step('Word stili (Normal, Heading 1–3)', async () => { await wordStylesInPlace(ctx, c); });
    try { stylesOk = await wordStylesOk(ctx, c); } catch (e) { stylesOk = false; }
    if (c.pages) await step('lappušu numuri', async () => { await setPageNumbers(ctx, c, c.tocNoNum && firstMain ? firstMain - 1 : c.titleNoNum ? 1 : 0); });
    if (c.toc && Office.context.requirements.isSetSupported('WordApi', '1.5')) await step('satura atjaunināšana', async () => {
      const fl = ctx.document.body.fields; fl.load('items/code'); await ctx.sync();
      fl.items.filter(f => /TOC/.test(f.code)).forEach(f => f.updateResult()); await ctx.sync();
    });
  });
  return { done, fail, stylesOk };
}
Object.assign(ACT_EXTRA, {
  async wordFmtOpen(el) {
    if (!wordReady) return toast('Formatēšana darbojas Word sānu panelī', 'err');
    // 1. solis — metodiskie norādījumi (vai izlaist)
    if (!el?.dataset?.form) { const missing = await ensureGuideTexts(); gfLast = guideFmt(); if (gfLast) gfLast.missing = missing; else if (missing.length) gfLast = { found: {}, q: {}, docs: [], missing }; return openModal({ title: `${ico('book')} 1. Metodiskie norādījumi`, body: wordGuideStepHTML(gfLast), foot: S.guidelines.length ? '' : `<button class="btn" data-act="closeModal">Atcelt</button>` }); }
    openModal({ title: `${ico('pen')} Formatējums`, body: wordFmtForm(), foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="wordFmtCheck">${ico('search')} Tālāk: pārbaudīt</button>` });
  },
  async wordFmtCheck() {
    if (!wordReady) return toast('Formatēšana darbojas Word sānu panelī', 'err');
    const c = fmtRead();
    try {
      toast('Pārbauda dokumentu…'); const ps = await wordFmtScan();
      const chars = ps.reduce((s, p) => s + p.t.trim().length, 0);
      if (chars < 300) { const parts = skelParts(c); return openModal({ title: `${ico('file')} Jauns dokuments`, body: `<p class="small">Dokuments ir tukšs. WriteVibe sagatavos darba sagatavi${c.fromGuide ? ' pēc metodiskajiem norādījumiem' : ''}: ${esc(c.font)} ${c.size} pt, rindstarpa ${c.spacing}, atkāpe ${c.indent} cm, virsrakstu stili, ${c.breaks ? 'katra daļa jaunā lapā, ' : ''}saturs un lappušu numuri.</p><label class="f" style="margin-top:8px">Darba struktūra — katra daļa savā rindā (1., 1.1., 1.1.1. — virsrakstu līmeņi)<textarea id="skel-parts" rows="14" style="font-size:13px">${esc(parts.join('\n'))}</textarea></label><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm" data-act="skelDef">Tipiskā struktūra</button></div><p class="small muted" style="margin-top:6px">Nodaļu nosaukumus [iekavās] pēc tam pārraksti.</p>`, foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="wordSkelGo">${ico('check')} Sagatavot</button>` }); }
      const heads = ps.filter(p => p.lvl);
      fmtPlan = { c, heads };
      const body = ps.filter(p => !p.lvl && p.t.trim()).length;
      openModal({ title: `${ico('pen')} Sakārtot formatējumu`, body: `<p class="small">${c.body ? `Pamatteksts: <b>${body}</b> rindkopas → ${esc(c.font)} ${c.size} pt, rindstarpa ${c.spacing}, atkāpe ${c.indent} cm, abpusēji.` : ''}</p>
        ${c.heads ? `<p class="small" style="margin-top:6px"><b>Virsraksti (${heads.length})</b> — noņem ķeksi, ja tas nav virsraksts:</p><div class="fmt-heads">${heads.map((h, k) => `<label class="row nowrap small fmt-h l${h.lvl}"><input type="checkbox" data-fh="${k}" checked><select data-fl="${k}">${[[1, '1'], [2, '2'], [3, '3'], ['T', 'bez numura']].map(([l, n]) => `<option value="${l}" ${l === h.lvl ? 'selected' : ''}>${n}</option>`).join('')}</select><span>${esc(h.t.slice(0, 90))}</span>${h.had ? '' : '<span class="chip">jauns</span>'}</label>`).join('') || '<p class="muted small">Virsrakstus neatradu.</p>'}</div>` : ''}
        <p class="small muted" style="margin-top:8px">${c.pages ? 'Lappušu numuri apakšā centrā. ' : ''}${c.toc ? 'Satura rādītājs tiks ielikts kursora vietā. ' : ''}</p>`,
        foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="wordFmtGo">${ico('check')} Sakārtot</button>` });
    } catch (e) { toast('Word: ' + e.message, 'err'); }
  },
  async wordFmtCopy(el) {
    if (!wordReady) return; if (el) el.disabled = true;
    try { toast('Gatavo kopiju…'); await wordStyledCopy(fmtCfg()); closeModal(); toast('Kopija atvērta jaunā Word logā — saglabā to (File → Save As)'); track('word_styled_copy'); }
    catch (e) { if (el) el.disabled = false; toast('Word: ' + e.message, 'err'); }
  },
  async wordHead(el) {
    if (!wordReady) return toast('Darbojas Word sānu panelī', 'err');
    const l = el.dataset.l, c = fmtCfg();
    try {
      const n = await Word.run(async ctx => {
        const ps = ctx.document.getSelection().paragraphs; ps.load('items/text'); await ctx.sync();
        ps.items.forEach(p => {
          if (l === '0') { p.styleBuiltIn = 'Normal'; p.font.name = c.font; p.font.size = c.size; p.font.bold = false; p.font.italic = false; p.font.allCaps = false; p.alignment = 'Justified'; p.firstLineIndent = c.indent * 28.3465; p.lineSpacing = c.spacing * c.size * 1.15; p.spaceBefore = 0; p.spaceAfter = 0; return; }
          p.styleBuiltIn = HSTYLE[l][0]; fmtHeadPara(p, +l, c);
        });
        await ctx.sync(); return ps.items.length;
      });
      toast(l === '0' ? 'Pamatteksts' : `Virsraksts ${l}` + (n > 1 ? ` (${n} rindkopas)` : '')); wordLastSig = ''; setTimeout(() => wordRefresh(false), 1200);
    } catch (e) { toast('Word: ' + e.message, 'err'); }
  },
  async wordFmtGo() {
    if (!fmtPlan) return;
    const heads = fmtPlan.heads.map((h, k) => ({ i: h.i, lvl: $(`[data-fh="${k}"]`)?.checked ? (v => v === 'T' ? 'T' : +v)($(`[data-fl="${k}"]`)?.value || h.lvl) : 0 })).filter(h => h.lvl);
    closeModal();
    try {
      await wordRefresh('force');
      // Word 2021: atvērtā dokumentā stilus un malas nevar pārtaisīt — dokuments tiek pārrakstīts no jauna jaunā logā
      if (!Office.context.requirements.isSetSupported('WordApi', '1.5')) {
        const hm = new Map(); heads.forEach(h => { const src = fmtPlan.heads.find(x => x.i === h.i); if (src && src.t.trim()) hm.set(normT(src.t), h.lvl); });
        try {
          toast('Pārraksta dokumentu pēc prasībām…'); await wordRebuiltCopy(fmtPlan.c, hm); track('word_rebuild', { heads: hm.size });
          return openModal({ title: `${ico('check')} Formatējums`, narrow: true, body: `<p class="small"><b>Sakārtotais dokuments ir atvērts jaunā Word logā</b> (Document…). Tas ir pārrakstīts pēc prasībām: Word stili (Normal, Heading 1–3), ${hm.size} virsraksti, jauns saturs, lappušu numuri${[fmtPlan.c.mTop, fmtPlan.c.mLeft].some(x => x) ? ', lapas malas' : ''}. Teksts, tabulas, attēli un saraksti paliek.</p><p class="small" style="margin-top:8px">Atverot Word var jautāt <b>“Update the fields?”</b> — spied <b>Yes</b>, tad saturā ieliksies lappušu numuri.</p><p class="small" style="margin-top:8px">Saglabā jauno dokumentu (File → Save As) un turpini darbu tajā. Šis logs paliek nemainīts.</p>`, foot: `<button class="btn primary" data-act="closeModal">Labi</button>` });
        } catch (e) { console.warn('pārrakstīšana', e); toast('Jaunu dokumentu neizdevās izveidot — sakārto šajā logā', 'err'); }
      }
      toast('Sakārto formatējumu…'); const res = await wordFmtApply(fmtPlan.c, heads);
      const m = [fmtPlan.c.mTop, fmtPlan.c.mBottom, fmtPlan.c.mLeft, fmtPlan.c.mRight];
      // Word 2021: stilus un malas atvērtā dokumentā mainīt nevar — noformētā kopija atveras uzreiz
      let copied = false; if (!res.stylesOk || m.some(x => x)) { try { toast('Atver noformēto dokumentu…'); await wordStyledCopy(fmtPlan.c); copied = true; track('word_styled_copy', { auto: 1 }); } catch (e) { console.warn('kopija', e); res.fail.push('noformētā kopija (' + e.message + ')'); } }
      openModal({ title: `${ico('check')} Formatējums`, narrow: true, body: `${res.done.length ? `<p class="small"><b>Izdarīts:</b> ${res.done.map(esc).join(', ')}.</p>` : ''}${res.fail.length ? `<p class="small err-text" style="margin-top:6px"><b>Neizdevās:</b> ${res.fail.map(esc).join(', ')}</p>` : ''}
        ${fmtPlan.c.toc ? `<p class="small" style="margin-top:8px"><b>Saturs</b> ir Word satura rādītājs. Ja vēlāk maini tekstu: <b>References → Update Table</b>.</p>` : ''}
        ${copied ? `<div class="card" style="margin-top:10px;padding:10px;border-color:var(--accent)"><p class="small"><b>Pilnībā noformētais dokuments ir atvērts jaunā Word logā</b> (Document…). Tajā ir pārtaisīti Word stili — Heading 1–3 un Normal (${esc(fmtPlan.c.font)}, melns, treknraksts)${m.some(x => x) ? ' — un lapas malas' : ''}. Saglabā to (File → Save As) un turpini darbu tajā.</p><p class="small muted" style="margin-top:6px">Šajā logā teksts izskatās pareizi, bet Heading stili paliek vecie — Word 2021 neļauj tos mainīt atvērtā dokumentā.</p></div>` : ''}
        ${!copied && (!res.stylesOk || m.some(x => x)) ? `<div class="card" style="margin-top:10px;padding:10px;border-color:var(--accent)"><p class="small"><b>Word stili${m.some(x => x) ? ' un lapas malas' : ''}.</b> Teksts jau izskatās pēc prasībām, bet šī Word versija neļauj panelim mainīt ${!res.stylesOk ? 'pašus stilus (Home → Styles → Heading 1…)' : ''}${!res.stylesOk && m.some(x => x) ? ' un ' : ''}${m.some(x => x) ? `lapas malas (${m.map(x => x || '–').join(' / ')} cm)` : ''}. Poga atvērs šī dokumenta kopiju jaunā logā, kur tas viss ir iestatīts — saglabā to un turpini darbu tajā.</p>
          <button class="btn primary" data-act="wordFmtCopy" style="width:100%;margin-top:8px">${ico('file')} Atvērt pilnībā noformētu kopiju</button></div>` : ''}
        <p class="small muted" style="margin-top:8px">Atsaukt: Ctrl+Z (vairākas reizes).</p>`, foot: `<button class="btn" data-act="closeModal">Labi</button>` });
      track('word_format', { heads: heads.length }); wordLastSig = ''; setTimeout(() => wordRefresh(false), 1500);
    } catch (e) { toast('Word: ' + e.message, 'err'); }
  },
});

/* --- Word dokumenta piesaiste WriteVibe darbam --- */
function wordBindHTML() {
  const others = PROJ.list.filter(p => p.id !== PROJ.current);
  return `<section class="card" id="word-bind" style="margin-bottom:14px;border-color:var(--accent)"><div class="card-head"><h2>${ico('file')} ${esc(wordName)}</h2></div>
    <p class="small">Šis Word dokuments vēl nav saistīts ar WriteVibe darbu. Analīze zemāk ir par šo dokumentu, bet versijas un sinhronizācija sāksies, kad izvēlēsies darbu.</p>
    <div class="wz-opts" style="margin-top:10px"><button class="btn primary" data-act="wordBindNew">${ico('plus')} Jauns darbs šim dokumentam</button><button class="btn" data-act="wordBindHere">Tas ir mans darbs “${esc(curProj().title)}”</button>${others.map(p => `<button class="btn sm" data-act="wordBindProj" data-id="${p.id}">Darbs “${esc(p.title)}”</button>`).join('')}</div></section>`;
}
Object.assign(ACT_EXTRA, {
  wordBindHere() { S.work.wordDoc = wordName; save(); wordBound = true; $('#word-bind')?.remove(); wordLastSig = ''; wordRefresh('force'); },
  wordBindNew() { createProject({ title: wordName.replace(/\.docx$/i, ''), typeId: S.settings.workTypeId || 'bakalaura', copySchool: true }); },
  wordBindProj(el) { const id = el.dataset.id, st = readJSON(projKey(id)); if (!st) return; st.work = st.work || {}; st.work.wordDoc = wordName; localStorage.setItem(projKey(id), JSON.stringify(st)); switchProject(id); },
});

/* --- Labojamais: saraksts ar to, kas jālabo uzreiz (no darba analīzes + CHEAKER) --- */
const FIXABLE = { 'Dubultas atstarpes': 'dbl', 'Atstarpe pirms pieturzīmes': 'punct', 'Defise skaitļu diapazonā (jālieto domuzīme “–”)': 'range' };
function wordIssues() {
  const a = WORK?.acad; if (!a) return [];
  const out = [], ex = e => (e || []).map(x => ({ t: x.t, loc: x.loc }));
  // atstarpes — no paša Word teksta (failā tās var būt jau saspiestas)
  const own = [['Dubultas atstarpes', /\S {2,}\S/g], ['Atstarpe pirms pieturzīmes', / +[,;:!?](?!\d)| +\.(?![\d.])/g]];
  const typo = (a.typo || []).filter(t => !wordParas || !own.some(o => o[0] === t.label));
  if (wordParas) own.forEach(([label, re]) => { let n = 0; const e = []; wordParas.forEach(p => { for (const m of p.matchAll(re)) { n++; if (e.length < 6) e.push({ t: p.slice(Math.max(0, m.index - 30), m.index + m[0].length + 20) }); } }); if (n) typo.unshift({ label, n, ex: e }); });
  typo.forEach(t => out.push({ sev: FIXABLE[t.label] ? 'warn' : 'info', title: t.label, n: t.n, ex: ex(t.ex), fix: FIXABLE[t.label] }));
  if (a.orphan?.length) out.push({ sev: 'err', title: 'Atsauces tekstā bez avota sarakstā', n: a.orphan.length, ex: a.orphan.slice(0, 6).map(o => ({ t: `${(o.names || [o.fam]).join(', ')}, ${o.year}`, q: `${o.fam}, ${o.year}` })) });
  if (a.uncited?.length) out.push({ sev: 'warn', title: 'Avoti sarakstā, uz kuriem nav atsauces', n: a.uncited.length, ex: ex(a.uncited) });
  (a.refIssues || []).filter(r => r.lvl !== 'info' || /skatīšanās datuma/.test(r.msg)).forEach(r => out.push({ sev: r.lvl === 'err' ? 'err' : r.lvl === 'warn' ? 'warn' : 'info', title: r.msg, n: (r.ex || []).length || 1, ex: ex(r.ex) }));
  (a.captions?.issues || []).forEach(c => out.push({ sev: c.lvl === 'err' ? 'err' : 'warn', title: c.msg || c.t, n: 1, ex: ex(c.ex) }));
  if (WORK.headings === 0 || (Array.isArray(WORK.headings) && !WORK.headings.length)) out.push({ sev: 'warn', title: 'Nav Word virsrakstu stilu (vajag automātiskajam saturam)', n: 1, ex: [], act: 'wordFmtOpen' });
  const v = lastVersion(), ck = v?.cheaker;
  if (!ck) out.push({ sev: 'info', title: 'CHEAKER vēl nav pārbaudījis šo versiju', n: 0, ex: [], act: 'toCheaker' });
  else (ck.signals || []).filter(s => s.lvl === 'high' || s.lvl === 'med').forEach(s => out.push({ sev: s.lvl === 'high' ? 'err' : 'warn', title: 'CHEAKER: ' + s.t, n: 0, ex: [], act: 'toCheaker' }));
  const ord = { err: 0, warn: 1, info: 2 }; return out.sort((x, y) => ord[x.sev] - ord[y.sev]);
}
let wiPos = {};
function wordIssuesHTML() {
  const L = wordIssues(), bad = L.filter(x => x.sev !== 'info').length;
  return `<section class="card" id="word-issues" style="margin-bottom:16px"><div class="card-head"><h2>${ico('alert')} Jālabo</h2><span class="chip ${bad ? 'warn' : 'ok'}">${bad ? bad + ' vietas' : 'viss kārtībā'}</span></div>
    ${L.length ? `<div class="wi-list">${L.map((x, i) => `<div class="wi ${x.sev}"><div class="wi-h"><b>${esc(x.title)}</b>${x.n ? `<span class="chip">${x.n}</span>` : ''}</div>
      ${x.ex[0] ? `<div class="wi-ex small muted">${esc(x.ex[(wiPos[i] || 0) % x.ex.length].t)}</div>` : ''}
      <div class="wi-b">${x.ex.length ? `<button class="btn sm" data-act="wiShow" data-i="${i}">${ico('search')} Rādīt${x.ex.length > 1 ? ` ${((wiPos[i] || 0) % x.ex.length) + 1}/${x.ex.length}` : ''}</button>` : ''}${x.fix ? `<button class="btn sm primary" data-act="wiFix" data-fix="${x.fix}">${ico('check')} Labot visus</button>` : ''}${x.act ? `<button class="btn sm" data-act="${x.act}">${x.act === 'toCheaker' ? 'Pārbaudīt CHEAKER' : 'Formatēt'}</button>` : ''}</div></div>`).join('')}</div>` : '<p class="small muted">Nekas nav atrasts.</p>'}
  </section>`;
}
async function wordFixAll(kind) {
  let n = 0;
  await Word.run(async ctx => {
    const body = ctx.document.body;
    if (kind === 'dbl') for (let k = 0; k < 8; k++) { const r = body.search('  ', { matchCase: false }); r.load('items'); await ctx.sync(); if (!r.items.length) break; r.items.forEach(i => i.insertText(' ', 'Replace')); n += r.items.length; await ctx.sync(); }
    if (kind === 'punct') for (const p of [',', '.', ';', ':', '?', '!', ')']) for (let k = 0; k < 4; k++) {
      const r = body.search(' ' + p, { matchCase: false }); r.load('items/text'); await ctx.sync(); if (!r.items.length) break;
      const ok = r.items.filter(i => !(p === '.' && /\.\.$/.test(i.text))); ok.forEach(i => i.insertText(p, 'Replace')); n += ok.length; await ctx.sync(); if (ok.length < r.items.length) break;
    }
    if (kind === 'range') {
      const r = body.search('[0-9]-[0-9]', { matchWildcards: true }); r.load('items/text'); await ctx.sync();
      const ps = r.items.map(i => { const p = i.paragraphs.getFirst(); p.load('text'); return p; }); await ctx.sync();
      r.items.forEach((i, k) => { if (/https?:|www\.|doi|isbn|issn|tel\.|\+371/i.test(ps[k].text)) return; i.insertText(i.text.replace('-', '–'), 'Replace'); n++; }); await ctx.sync();
    }
  });
  return n;
}
Object.assign(ACT_EXTRA, {
  async wiShow(el) {
    const i = +el.dataset.i, x = wordIssues()[i]; if (!x?.ex.length) return;
    const k = (wiPos[i] || 0) % x.ex.length, e = x.ex[k]; wiPos[i] = k + 1;
    await wordGoto(e.loc, (e.q || e.t).replace(/^…|…$/g, ''));
    const box = $('#word-issues'); if (box) box.outerHTML = wordIssuesHTML();
  },
  async wiFix(el) {
    if (!wordReady) return;
    try { toast('Labo…'); const n = await wordFixAll(el.dataset.fix); toast(n ? `Izlabotas ${n} vietas` : 'Nekas nebija jālabo', 'ok'); track('word_fix', { kind: el.dataset.fix, n }); wordLastSig = ''; setTimeout(() => wordRefresh(false), 800); }
    catch (e) { toast('Word: ' + e.message, 'err'); }
  },
  wordIssuesGo() { if (current !== 'darbs') go('darbs'); setTimeout(() => focusBlock('#word-issues'), 120); },
});

/* --- Metodiskie norādījumi → formatējuma prasības --- */
const num = s => +String(s).replace(',', '.');
function guideTexts() { return S.guidelines.filter(g => g.use !== false).map(g => DOCS.get(g.id)).filter(Boolean).map(d => ({ name: d.name, text: d.pages.join('\n') })); }
// Nolasa noformējuma prasības no viena dokumenta teksta (arī tabulas “Parametri — Noteikumi”)
function fmtFromText(T) {
  const found = {}, q = {}, cut = (i, n) => T.slice(Math.max(0, i - 30), i + n + 40).replace(/\s+/g, ' ').trim();
  const take = (k, re, f) => { if (found[k] !== undefined) return; const m = T.match(re); if (!m) return; const v = f(m); if (v === undefined || v === null || Number.isNaN(v)) return; found[k] = v; q[k] = cut(m.index, m[0].length); };
  const region = (startRe, endRe) => { const m = T.match(startRe); if (!m) return null; const rest = T.slice(m.index), e = rest.slice(m[0].length).search(endRe); return { text: e > 0 ? rest.slice(0, m[0].length + e) : rest.slice(0, 600), i: m.index }; };
  // tabulas formāts
  take('spacing', /Intervāls starp rindām[^\n]*\n\s*(\d(?:[,.]\d)?|Single|Double|vienkārš\p{L}*|divkārš\p{L}*)/iu, m => /single|vienk/i.test(m[1]) ? 1 : /double|divk/i.test(m[1]) ? 2 : num(m[1]));
  take('font', /Burtu tips[^\n]*\n\s*(Times New Roman|Arial|Calibri|Cambria)/iu, m => m[1]);
  const sz = region(/Burtu lielums[^\n]*/iu, /Rindas garums|Malu platums|Rindu skaits/iu);
  if (sz) {
    const labs = [...sz.text.matchAll(/-\s*(tekstā|nodaļu virsrakst\p{L}*|apakšnodaļu virsrakst\p{L}*|paragrāfu virsrakst\p{L}*|tabulu, attēlu virsrakst\p{L}*|tabulās)/giu)].map(m => m[1].toLowerCase());
    const vals = [...sz.text.matchAll(/(\d{1,2})\s*\(([^)]*)\)/g)];
    labs.forEach((l, k) => { const v = vals[k]; if (!v) return; const n = +v[1], st = v[2];
      if (/^tekstā/.test(l)) { found.size = n; q.size = 'tekstā ' + v[0]; }
      else if (/^nodaļu/.test(l)) { found.h1 = n; q.h1 = 'nodaļu virsrakstos ' + v[0]; if (/all caps|lielie/i.test(st + l + sz.text.slice(0, 200))) { found.h1Caps = true; q.h1Caps = 'nodaļu virsrakstos (lielie burti), ' + v[0]; } }
      else if (/^apakšnodaļu/.test(l)) { found.h2 = n; q.h2 = 'apakšnodaļu virsrakstos ' + v[0]; found.h2Italic = /italic/i.test(st); }
      else if (/^paragrāfu/.test(l)) { found.h3 = n; q.h3 = 'paragrāfu virsrakstos ' + v[0]; found.h3Italic = /italic/i.test(st); }
    });
  }
  const mg = region(/Malu platums[^\n]*/iu, /Rindkopas|apjoms|Rindas garums/iu);
  if (mg) {
    const labs = [...mg.text.matchAll(/-\s*(kreisā|labā|augšējā un apakšējā|augšējā|apakšējā)/giu)].map(m => m[1].toLowerCase());
    const vals = [...mg.text.matchAll(/(\d+(?:[,.]\d+)?)(?:\s*[-–]\s*(\d+(?:[,.]\d+)?))?\s*cm/g)];
    labs.forEach((l, k) => { const v = vals[k]; if (!v) return; const n = num(v[2] || v[1]), shown = v[0];
      const set = key => { found[key] = n; q[key] = l + ' mala: ' + shown; };
      if (l === 'kreisā') set('mLeft'); else if (l === 'labā') set('mRight'); else if (l === 'augšējā') set('mTop'); else if (l === 'apakšējā') set('mBottom'); else { set('mTop'); set('mBottom'); }
    });
  }
  take('indent', /Rindkopas atkāpe[^\n\d]{0,40}\n?\s*(\d(?:[,.]\d{1,2})?)\s*cm/iu, m => num(m[1]));
  // brīvs teksts
  take('font', /(Times New Roman|Arial|Calibri|Cambria|Garamond)/iu, m => m[1]);
  take('size', /\b(1[0-4])\s*(?:pt|punkt\p{L}*)[^.\n]{0,40}?(?:burt|fonts|šrift|teksts|lielum)/iu, m => num(m[1]));
  take('size', /(?:burt(?:u|i)|fonta|šrift[as]?|teksta)[^.\n]{0,60}?\b(1[0-4])\s*(?:pt|punkt)/iu, m => num(m[1]));
  take('spacing', /\b(1[,.]5|1|2)\s*(?:rindu intervāl|rindstarp|rindu atstarp)/iu, m => num(m[1]));
  take('spacing', /(?:rindstarp\p{L}*|rindu atstarp\p{L}*|rindu intervāl\p{L}*)[^.\n]{0,40}?\b([12](?:[,.][05])?)\b/iu, m => num(m[1]));
  take('indent', /atkāp\p{L}*[^.\n]{0,50}?\b(\d[,.]\d{1,2})\s*cm/iu, m => num(m[1]));
  take('mLeft', /kreis\p{L}*\s*(?:mal|piemal)\p{L}*[^.\n]{0,20}?\b(\d(?:[,.]\d)?)\s*cm/iu, m => num(m[1]));
  take('mRight', /lab\p{L}*\s*(?:mal|piemal)\p{L}*[^.\n]{0,20}?\b(\d(?:[,.]\d)?)\s*cm/iu, m => num(m[1]));
  take('mTop', /augš\p{L}*\s*(?:mal|piemal)\p{L}*[^.\n]{0,20}?\b(\d(?:[,.]\d)?)\s*cm/iu, m => num(m[1]));
  take('mBottom', /apakš\p{L}*\s*(?:mal|piemal)\p{L}*[^.\n]{0,20}?\b(\d(?:[,.]\d)?)\s*cm/iu, m => num(m[1]));
  take('h1', /(?:nodaļ\p{L}*|daļ\p{L}*)\s*(?:nosaukum|virsrakst)\p{L}*[^.\n]{0,60}?\b(1[2-8])\s*(?:pt|punkt)/iu, m => num(m[1]));
  take('h2', /apakšnodaļ\p{L}*[^.\n]{0,60}?\b(1[0-6])\s*(?:pt|punkt)/iu, m => num(m[1]));
  take('h1Caps', /(?:nodaļ\p{L}*|virsrakst\p{L}*)[^.\n]{0,60}?(?:lielajiem|lielie) burt/iu, () => true);
  take('breaks', /(?:katr\p{L}*|nodaļ\p{L}*|ievad\p{L}*)[^.\n]{0,60}?jaun\p{L}* (?:lap|lappus|lapaspus)/iu, () => true);
  take('introTop', /ievad\p{L}*[^.\n]{0,50}?(\d{1,2})\s*cm\s*atkāp\p{L}*\s*no\s*augš/iu, m => num(m[1]));
  take('pageNum', /lappu\p{L}*\s*(?:numur|numerācij)\p{L}*[^.\n]{0,80}?(apakš\p{L}*|augš\p{L}*)[^.\n]{0,30}?(centr\p{L}*|vidū|lab\p{L}*)?/iu, m => (/augš/i.test(m[1]) ? 'top' : 'bottom') + '-' + (/lab/i.test(m[2] || '') ? 'right' : 'center'));
  take('titleNoNum', /titullap\p{L}*\s*numur\p{L}*\s*(?:neraksta|nenorāda|neliek)/iu, () => true);
  take('titleNoNum', /titullap\p{L}*[^.]{0,60}?nenumur\p{L}*/iu, () => true);
  take('tocNoNum', /satura rādītāj\p{L}*\s*lap\p{L}*[^.]{0,20}?nenumur\p{L}*|ne satura rādītāj\p{L}*[^.]{0,30}?nenumur\p{L}*/iu, () => true);
  take('align', /(abpus\p{L}* (?:izlīdzin|līdzin)\p{L}*|izlīdzin\p{L}* (?:pēc|pa) abām mal)/iu, () => 'Justified');
  // daļu nosaukumi, ko norādījumi nosaka (piem. “Izmantotās literatūras saraksts”, galvojums darba beigās)
  { const ln = T.match(/nodaļ\p{L}*\s+ar\s+nosaukumu\s+[“"„]([^”"]{5,60})[”"]/iu); if (ln && /literatūr|avot/i.test(ln[1])) found.litName = ln[1].trim(); }
  if (/beigās\s+ir\s+jābūt\s+pievienotam\s+galvojum/iu.test(T.replace(/\s+/g, ' '))) found.declName = 'Galvojums';
  // darba daļas (struktūra)
  const sm = T.match(/(?:Darba struktūra|darbā ietvertas šādas daļas|darba struktūra ir šāda|sastāv no šādām daļām)[^:\n]*:\s*\n/iu);
  if (sm) {
    const lines = T.slice(sm.index + sm[0].length).split('\n').map(s => s.trim()).filter(Boolean), parts = [];
    for (const l of lines.slice(0, 24)) { if (l.length > 110) break; const s = l.replace(/^[-•–]\s*/, ''); if (/^(ja |atļauj|apliecinājums par|recenzij|ētikas)/i.test(s)) continue; if (!/[;.:]$/.test(l) && parts.length > 3 && !/^\d/.test(l)) break; if (parts.some(x => /^(\d+\.\s*)?pielikum/i.test(x)) && !/kopsavilk|anotāc|summary|abstract/i.test(s)) break; parts.push(s); }
    const norm = normParts(parts); if (norm.length >= 4) { found.parts = norm; q.parts = parts.slice(0, 6).join(' ') + '…'; }
  }
  // Brīvs teksts “sarakstā” (piem. LBTU MVZF): PDF bieži sarauj vārdus (“a tstarpe”), tāpēc meklē salīmētā kopijā
  const U = T.replace(/([ \n(])(\p{L}) (\p{Ll}{2,})/gu, '$1$2$3').replace(/\s+/g, ' ');
  const takeU = (k, re, f) => { if (found[k] !== undefined) return; const m = U.match(re); if (!m) return; const v = f(m); if (v === undefined || v === null || Number.isNaN(v)) return; found[k] = v; q[k] = U.slice(Math.max(0, m.index - 30), m.index + m[0].length + 30).trim(); };
  takeU('spacing', /\b(1[.,]5|1[.,]15|1|2)\s*(?:atstarp\p{L}*|rindstarp\p{L}*|intervāl\p{L}*)\s*(?:starp rind\p{L}*)?/iu, m => num(m[1]));
  takeU('align', /(?:izlīdzin\p{L}* abās malās|\bJustify\b|taisnot\p{L}*)/iu, () => 'Justified');
  takeU('indent', /\b(\d[.,]\d{1,2})\s*(?:cm|pt)?\s*atkāp\p{L}*/iu, m => { const v = num(m[1]); return v > 0 && v <= 3 ? v : undefined; });
  // malas milimetros: “25 mm atkāpēm no lapas augšas, apakšas un labās malas, bet 35 mm no kreisās malas”
  if (found.mLeft === undefined && /\d{1,2}\s*mm[^.]{0,80}(augš|apakš|kreis|lab)/iu.test(U)) {
    const seg = U.match(/\d{1,2}\s*mm[^.]*?(?:malas|malām)[^.]*/iu);
    if (seg) for (const m of seg[0].matchAll(/(\d{1,2})\s*mm([^0-9]*)/giu)) { const cm = +m[1] / 10, t = m[2];
      [['mTop', /augš/i], ['mBottom', /apakš/i], ['mRight', /lab\p{L}*/iu], ['mLeft', /kreis/i]].forEach(([k, re]) => { if (re.test(t) && found[k] === undefined) { found[k] = cm; q[k] = seg[0].slice(0, 140); } }); }
  }
  // virsrakstu līmeņi “Heading 1/2/3 … 14 pt, lielie, izceltie burti”
  const hd = [...U.matchAll(/Heading\s*([123])\b/giu)];
  hd.forEach((m, i) => { const lv = m[1], key = 'h' + lv; if (found[key] !== undefined) return; const seg = U.slice(m.index, (hd[i + 1] || { index: m.index + 400 }).index);
    const sz = seg.match(/burtu lielums ir (\d{1,2})\s*pt|(\d{1,2})\s*pt/iu); if (!sz) return; const v = +(sz[1] || sz[2]); if (v < 10 || v > 20) return;
    found[key] = v; q[key] = seg.slice(0, 160);
    if (lv === '1' && found.h1Caps === undefined && /lielie|all caps/iu.test(seg)) { found.h1Caps = true; q.h1Caps = seg.slice(0, 160); }
    if (lv !== '1' && /italic|slīp/iu.test(seg.slice(0, 200)) && !/bold/iu.test(seg.slice(0, 120))) found[key + 'Italic'] = true; });
  takeU('h1Center', /(?:^|[.;)]\s*|\d\)\s*)virsrak\s?st(?:i|us)\s+(?:ir\s+)?(?:jā)?novieto\p{L}*[^.]{0,30}?(?:centrā|vidū)|nodaļu virsrakst\p{L}*[^.]{0,60}?(?:centrā|centrē)/iu, () => true);
  takeU('hCenter', /(?:^|[.;)]\s*|\d\)\s*)virsrak\s?st(?:i)\s+(?:ir\s+)?(?:jā)?novieto\p{L}*[^.]{0,30}?(?:centrā|vidū)/iu, () => true);
  takeU('hBefore', /Before\s*(\d{1,2})\s*pt/i, m => +m[1]);
  takeU('hAfter', /After\s*(\d{1,2})\s*pt/i, m => +m[1]);
  takeU('pageNum', /(?:lap\p{L}*|lappus\p{L}*)\s*numur\p{L}*[^.]{0,60}?(apakš\p{L}*|augš\p{L}*)[^.]{0,40}?(vidū|centr\p{L}*|lab\p{L}*)/iu, m => (/augš/i.test(m[1]) ? 'top' : 'bottom') + '-' + (/lab/i.test(m[2]) ? 'right' : 'center'));
  return { found, q };
}
function normParts(list) {
  const out = []; let inMain = false, ch = 0;
  for (let s of list) {
    s = s.replace(/^\d+\.\s*(?!nodaļa)/i, '').replace(/[;.:]$/, '').trim();
    const nod = s.match(/^(\d+)\.?\s*nodaļa\s*[“"«]?([^”"»]+)[”"»]?/i);
    if (/^titullap/i.test(s)) { out.push('Titullapa'); continue; }
    if (/^(anotācij|kopsavilkum)/i.test(s)) { out.push('Anotācija'); if (/angļu/i.test(s)) out.push('Annotation'); continue; }
    if (/^satur/i.test(s)) { out.push('Saturs'); continue; }
    if (/^ievad/i.test(s)) { out.push('Ievads'); inMain = true; continue; }
    if (/^secinājum/i.test(s)) { out.push('Secinājumi'); inMain = false; continue; }
    if (/^(priekšlikum|rekomendācij)/i.test(s)) { out.push('Priekšlikumi'); continue; }
    if (/^pielikum/i.test(s)) { out.push('Pielikumi'); continue; }
    const theory = t => /^(literatūras apskats|teorētisk\p{L}* (apskats|pamatojums|daļa)|literatūras analīze)$/iu.test(t.trim()) ? '[Nodaļas nosaukums]' : t.trim();
    if (nod) { ch = +nod[1]; out.push(`${ch}. ${theory(nod[2])}`); continue; }
    if (inMain) { ch++; out.push(`${ch}. ${theory(s)}`); continue; }
    out.push(s.charAt(0).toUpperCase() + s.slice(1));
  }
  return out;
}
/* Word panelim ir sava pārlūka atmiņa: ja norādījumi ielikti citur, to tekstu paņem no Google Drive */
async function ensureGuideTexts() {
  const miss = S.guidelines.filter(g => g.use !== false && !DOCS.get(g.id));
  if (!miss.length) return [];
  if (typeof GOOGLE_ON !== 'undefined' && GOOGLE_ON && S.account && typeof dFind === 'function') {
    try { if (!tokenValid()) await requestToken(); } catch (e) { }
    for (const g of miss) {
      try { const fj = await dFind(`terminalis-guide-${g.id}.json`); if (!fj) continue; const d = await dRead(fj.id); if (d && d.pages) { await idb.put('docs', d); DOCS.set(g.id, d); } } catch (e) { }
    }
  }
  return S.guidelines.filter(g => g.use !== false && !DOCS.get(g.id)).map(g => g.name);
}
function guideFmt() {
  const docs = guideTexts(); if (!docs.length) return null;
  // vispirms .docx/PDF, vecais .doc (nepilnīga nolasīšana) — tikai papildina
  const per = docs.map(d => ({ name: d.name, weak: /\.doc$/i.test(d.name), ...fmtFromText(d.text) })).sort((a, b) => a.weak - b.weak), found = {}, q = {}, conflicts = {};
  per.forEach(p => Object.entries(p.found).forEach(([k, v]) => {
    if (p.weak && /^h[123]|^size$/.test(k) && found.size !== undefined) return;
    if (found[k] === undefined) { found[k] = v; q[k] = p.q[k] + ' — ' + p.name; conflicts[k] = [{ doc: p.name, v, q: p.q[k] }]; }
    else if (JSON.stringify(found[k]) !== JSON.stringify(v) && (!p.weak || k === 'parts')) conflicts[k].push({ doc: p.name, v, q: p.q[k] });
  }));
  Object.keys(conflicts).forEach(k => { if (conflicts[k].length < 2) delete conflicts[k]; });
  const weak = docs.filter(d => /\.doc$/i.test(d.name)).map(d => d.name);
  return { found, q, conflicts, docs: docs.map(d => d.name), weak };
}
async function guideFmtAI() {
  const docs = guideTexts(); if (!docs.length || !aiReady()) return null;
  const txt = docs.map(d => d.text).join('\n').slice(0, 120000);
  const out = await aiAsk('Tu nolasi augstskolas metodiskos norādījumus un atgriez TIKAI JSON bez paskaidrojumiem.', `No šiem metodiskajiem norādījumiem izraksti noslēguma darba noformējuma prasības. Atgriez JSON ar laukiem (ja nav minēts — null): font (string), size (pt), spacing (rindstarpa, piem. 1.5), indent (pirmās rindas atkāpe cm), align ("Justified"|"Left"), mLeft, mRight, mTop, mBottom (cm), h1 (nodaļu virsrakstu pt), h2 (apakšnodaļu pt), h1Caps (bool), h1Center (bool), breaks (vai katra nodaļa jaunā lapā, bool), pageNum ("bottom-center"|"bottom-right"|"top-right"|null), toc (vai vajag saturu, bool), parts (masīvs ar obligāto daļu nosaukumiem secībā, piem. ["Titullapa","Anotācija","Saturs","Ievads",...]), quotes (objekts: lauks → īss citāts no norādījumiem).\n\n=== NORĀDĪJUMI ===\n${txt}`);
  const m = out.match(/\{[\s\S]*\}/); if (!m) throw new Error('AI neatgrieza JSON');
  const j = JSON.parse(m[0]); const found = {}, q = j.quotes || {};
  ['font', 'size', 'spacing', 'indent', 'align', 'mLeft', 'mRight', 'mTop', 'mBottom', 'h1', 'h2', 'h1Caps', 'h1Center', 'breaks', 'pageNum', 'toc', 'parts'].forEach(k => { if (j[k] !== null && j[k] !== undefined && j[k] !== '') found[k] = j[k]; });
  return { found, q, docs: docs.map(d => d.name), ai: true };
}
const GF_LABEL = { font: 'Fonts', size: 'Burtu izmērs, pt', spacing: 'Rindstarpa', indent: 'Atkāpe, cm', align: 'Līdzināšana', mLeft: 'Kreisā mala, cm', mRight: 'Labā mala, cm', mTop: 'Augšējā mala, cm', mBottom: 'Apakšējā mala, cm', h1: 'Nodaļu virsraksti, pt', h2: 'Apakšnodaļu virsraksti, pt', h1Caps: 'Nodaļas ar lielajiem burtiem', h3: 'Paragrāfu virsraksti, pt', h3Italic: 'Paragrāfu virsraksti slīprakstā', h2Italic: 'Apakšnodaļas slīprakstā', introTop: 'Ievads: atkāpe no augšas, cm', titleNoNum: 'Titullapā bez lpp. numura', h1Center: 'Nodaļas centrētas', hCenter: 'Visi virsraksti centrēti', hBefore: 'Atstarpe pirms virsraksta, pt', hAfter: 'Atstarpe pēc virsraksta, pt', tocNoNum: 'Saturā bez lpp. numura', litName: 'Literatūras saraksta nosaukums', declName: 'Darba beigās', breaks: 'Katra nodaļa jaunā lapā', pageNum: 'Lappušu numuri', toc: 'Saturs', parts: 'Daļas' };
const gfVal = (k, v) => v === true ? 'jā' : v === false ? 'nē' : Array.isArray(v) ? v.join(' · ') : k === 'align' ? (v === 'Justified' ? 'abpusēji' : 'pa kreisi') : k === 'pageNum' ? ({ 'bottom-center': 'apakšā centrā', 'bottom-right': 'apakšā labajā pusē', 'top-right': 'augšā labajā pusē' }[v] || v) : String(v);
let gfLast = null;
function wordGuideStepHTML(g) {
  if (!S.guidelines.length) return `<p class="small">Formatējumam jāatbilst <b>tavas augstskolas metodiskajiem norādījumiem</b>. Ieliec tos WriteVibe (PDF vai Word) — rīks no tiem nolasīs fontu, izmērus, rindstarpu, atkāpes, malas un daļu secību.</p>
    <div class="wz-opts" style="margin-top:10px"><button class="btn primary" data-act="wfGuideAdd">${ico('upload')} Ielikt metodiskos norādījumus</button><button class="btn" data-act="wfSkip">Izlaist — lietot tipiskās prasības</button></div>`;
  const keys = Object.keys(g?.found || {});
  if (g?.missing?.length && !(g.docs || []).length) return `<p class="small"><b>${esc(g.missing.join(', '))}</b> ir pievienoti citā pārlūkā vai ierīcē, bet Word panelim ir sava atmiņa, tāpēc šeit to teksta nav.</p>
    <p class="small muted" style="margin-top:6px">Ieliec metodiskos norādījumus vēlreiz šeit — rīks tos nolasīs un turpmāk saglabās arī tavā Google Drive, lai tie būtu pieejami visur.</p>
    <div class="wz-opts" style="margin-top:10px"><button class="btn primary" data-act="wfGuideAdd">${ico('upload')} Ielikt metodiskos norādījumus</button><button class="btn" data-act="wfSkip">Izlaist — lietot tipiskās prasības</button></div>`;
  return `<p class="small">No <b>${esc((g?.docs || []).join(', '))}</b>${g?.ai ? ' (nolasīja AI)' : ''} atrastās prasības:</p>
    ${g?.missing?.length ? `<p class="small warn-text" style="margin:6px 0">Nav nolasīti (pievienoti citā ierīcē): ${esc(g.missing.join(', '))}.</p>` : ''}
    ${g?.weak?.length ? `<p class="small warn-text" style="margin:6px 0">Vecais .doc formāts (${esc(g.weak.join(', '))}) nolasās nepilnīgi — tabulas var pazust. Precīzākai nolasīšanai saglabā to kā .docx un ieliec vēlreiz.</p>` : ''}
    ${keys.length ? `<div class="gf-list">${keys.map(k => { const cf = g.conflicts?.[k]; return `<div class="gf ${cf ? 'conf' : ''}"><span>${GF_LABEL[k] || k}</span>${cf ? `<select data-gfk="${k}">${cf.map((c, n) => `<option value="${n}">${esc(gfVal(k, c.v))} — ${esc(c.doc)}</option>`).join('')}</select><i class="small muted">Dokumenti atšķiras — izvēlies, kuru prasību lietot.</i>` : `<b>${esc(gfVal(k, g.found[k]))}</b>${g.q[k] ? `<i class="small muted">“${esc(String(g.q[k]).slice(0, 160))}”</i>` : ''}`}</div>`; }).join('')}</div>` : '<p class="small muted">Konkrētas noformējuma prasības tekstā neatradu.</p>'}
    <p class="small muted" style="margin-top:8px">Kas nav atrasts — paliek tipiskā vērtība. Nākamajā solī visu vari pārbaudīt un labot.</p>
    <div class="wz-opts" style="margin-top:10px"><button class="btn primary" data-act="wfUse">${ico('check')} Lietot šīs prasības</button>${aiReady() && !g?.ai ? `<button class="btn" data-act="wfAI">${ico('sparkle')} Precizēt ar AI</button>` : ''}<button class="btn sm" data-act="wfSkip">Izlaist</button></div>`;
}
function wfApplyFound(f) {
  // tikai no norādījumiem: iepriekšējie iestatījumi (slīpraksts, vecā struktūra u. c.) netiek saglabāti; kas nav atrasts — tipiskā vērtība
  const c = {};
  ['font', 'size', 'spacing', 'indent', 'h1', 'h2', 'h3', 'h2Italic', 'h3Italic', 'introTop', 'titleNoNum', 'tocNoNum', 'hCenter', 'hBefore', 'hAfter', 'litName', 'declName', 'h1Caps', 'breaks', 'toc', 'align', 'mLeft', 'mRight', 'mTop', 'mBottom', 'pageNum'].forEach(k => { if (f[k] !== undefined) c[k] = f[k]; });
  if (f.h1Center === false) c.h1Caps = false; if (f.pageNum) c.pages = true; if (f.parts) c.parts = f.parts;
  c.fromGuide = true; S.settings.fmt = c; save();
}
function wfFormModal() {
  const c = fmtCfg(), m = [c.mTop, c.mBottom, c.mLeft, c.mRight];
  openModal({ title: `${ico('pen')} Formatējums`, body: `${c.fromGuide ? '<p class="small"><span class="chip ok">no metodiskajiem norādījumiem</span></p>' : ''}${wordFmtForm()}${m.some(x => x) ? `<div class="gf-margins small"><b>Lapas malas</b> (Word tās jāiestata pašam): augšā ${m[0] || '–'} cm, apakšā ${m[1] || '–'} cm, kreisā ${m[2] || '–'} cm, labā ${m[3] || '–'} cm → <b>Layout → Margins → Custom Margins</b></div>` : ''}`,
    foot: `<button class="btn" data-act="wordFmtOpen">← Norādījumi</button><button class="btn primary" data-act="wordFmtCheck">${ico('search')} Tālāk: pārbaudīt</button>` });
}
Object.assign(ACT_EXTRA, {
  wfGuideAdd() { closeModal(); goFocus('vadlinijas', 'Dokumenti'); toast('Ieliec norādījumu failu, tad atgriezies Word panelī un spied “Formatēt”', 'info'); },
  wfSkip() { S.settings.fmt = { fromGuide: false }; save(); wfFormModal(); },
  wfUse() { if (gfLast) { $$('[data-gfk]').forEach(s => { const k = s.dataset.gfk, c = gfLast.conflicts[k][+s.value]; if (c) gfLast.found[k] = c.v; }); wfApplyFound(gfLast.found); } wfFormModal(); },
  async wfAI() {
    const b = $('#modal-body'); if (b) b.insertAdjacentHTML('beforeend', `<p class="muted small" id="wf-busy">${ico('refresh')} AI lasa norādījumus…</p>`);
    try { const g = await guideFmtAI(); if (g) { gfLast = g; $('#modal-body').innerHTML = wordGuideStepHTML(g); } } catch (e) { toast('AI: ' + e.message, 'err'); $('#wf-busy')?.remove(); }
  },
});

/* --- Jauns dokuments: darba sagatave pēc metodiskajiem norādījumiem --- */
const SKEL_DEF = ['Titullapa', 'Saturs', 'Ievads', '1. [Nodaļas nosaukums]', '1.1. [Apakšnodaļa]', '1.2. [Apakšnodaļa]', '2. Darba uzdevumi, pētīšanas metodes un pētījuma organizēšana', '2.1. Darba uzdevumi', '2.2. Pētīšanas metodes', '2.3. Pētījuma organizēšana', '3. [Nodaļas nosaukums]', '3.1. [Apakšnodaļa]', '3.2. [Apakšnodaļa]', 'Secinājumi', 'Literatūras saraksts', 'Pielikumi', 'Kopsavilkums', 'Summary', 'Apliecinājums'];
function skelParts(c) {
  const th = x => x.replace(/^(\d+\.\s*)(literatūras apskats|teorētisk\p{L}* (?:apskats|pamatojums|daļa)|literatūras analīze)\s*$/iu, '$1[Nodaļas nosaukums]');
  const p = (Array.isArray(c.parts) && c.parts.length >= 4 ? c.parts : SKEL_DEF).map(th).map(x => x.replace(/\[(?:Teorētiskās|Rezultātu) nodaļas nosaukums pēc darba tēmas\]/i, '[Nodaļas nosaukums]'));
  // ja norādījumos nodaļas nav uzskaitītas, ieliek paraugnodaļas pēc Ievada
  if (!p.some(x => /^\d/.test(x))) { const k = p.findIndex(x => /ievads/i.test(x)); if (k >= 0) return [...p.slice(0, k + 1), ...SKEL_DEF.filter(x => /^\d/.test(x)), ...p.slice(k + 1)]; }
  if (c.litName) p.forEach((x, i) => { if (/^(izmantot\p{L}*\s+)?(literatūras|avotu)\s+saraksts$|^izmantot\p{L}* (literatūra|avoti)$/iu.test(x)) p[i] = c.litName; });
  if (c.declName) p.forEach((x, i) => { if (/^(apliecinājums|galvojums)$/i.test(x)) p[i] = c.declName; });
  // nodaļai bez apakšnodaļām pieliek divas (nodaļu veido vismaz divas apakšnodaļas)
  const out = []; p.forEach((x, i) => { out.push(x); const m = /^(\d+)\.\s/.exec(x); if (m && !/^\d+\.\d/.test(p[i + 1] || '')) out.push(`${m[1]}.1. [Apakšnodaļa]`, `${m[1]}.2. [Apakšnodaļa]`); });
  return out;
}
/* Sagatave kā pilns .docx (stili, malas, saturs ar lappusēm, kājene) — atveras jaunā Word logā. Word 2021 tā iegūst pareizus stilus. */
function skelDocx(c) {
  const parts = skelParts(c), yr = new Date().getFullYear(), W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const P = (t, o = {}) => `<w:p><w:pPr>${o.st ? `<w:pStyle w:val="${o.st}"/>` : ''}${o.pb ? '<w:pageBreakBefore/>' : ''}${o.sb !== undefined || o.sa !== undefined ? `<w:spacing w:before="${Math.round((o.sb || 0) * 20)}" w:after="${Math.round((o.sa || 0) * 20)}"/>` : ''}${o.noInd ? '<w:ind w:firstLine="0"/>' : ''}${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}</w:pPr>${t ? `<w:r><w:rPr>${o.b ? '<w:b/><w:bCs/>' : ''}${o.caps ? '<w:caps/>' : ''}${o.sz ? `<w:sz w:val="${o.sz * 2}"/><w:szCs w:val="${o.sz * 2}"/>` : ''}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>` : ''}</w:p>`;
  const hc = c.h1Caps || c.h1Center || c.hCenter ? 'center' : 'left', out = [], ents = []; let page = 1, afterToc = false, tocIdx = -1, tocPage = 0;
  for (const part of parts) {
    const t = part.replace(/\.$/, ''), sub = /^\d+\.\d/.test(t), l3 = /^\d+\.\d+\.\d/.test(t);
    if (/^titullapa$/i.test(t)) {
      const pr = S.profile || {};
      out.push(P(pr.university || '[Augstskola]', { jc: 'center', noInd: true }), P('[Fakultāte / studiju programma]', { jc: 'center', noInd: true, sa: 120 }),
        P(pr.name || '[Vārds Uzvārds]', { jc: 'center', noInd: true, sb: 60 }), P((pr.title || '[DARBA NOSAUKUMS]').toUpperCase(), { jc: 'center', noInd: true, b: true, sz: c.h1, sb: 24, sa: 12 }),
        P(pr.workType || '[Darba veids]', { jc: 'center', noInd: true, sa: 120 }), P(`Darba vadītājs: ${pr.supervisor || '[grāds, vārds, uzvārds]'}`, { jc: 'right', noInd: true }), P(`Rīga ${yr}`, { jc: 'center', noInd: true, sb: 120 }));
      continue;
    }
    if (/^saturs$/i.test(t)) { if (out.length) page++; tocPage = page; afterToc = true; out.push(P('SATURS', { jc: hc, noInd: true, b: true, sz: c.h1, sa: 24, pb: out.length > 0 })); tocIdx = out.length; out.push(''); continue; }
    if (/^(anotācija|annotation|abstract|kopsavilkums|summary)$/i.test(t) && !afterToc) { if (out.length) page++; out.push(P(t.toUpperCase(), { jc: 'center', noInd: true, b: true, sz: c.h1, sa: 24, pb: out.length > 0 }), P('[Teksts]')); continue; }
    if (sub) { out.push(P(t, { st: l3 ? 'Heading3' : 'Heading2' }), P('[Teksts]')); ents.push({ text: t, lvl: l3 ? 3 : 2, page }); continue; }
    const brk = c.breaks !== false && out.length > 0; if (brk) page++;
    const intro = c.introTop && /^ievads$/i.test(t);
    out.push(P(t, { st: 'Heading1', pb: brk, ...(intro ? { sb: c.introTop * 28.3465, sa: hSpec(c, 1).after } : {}) }), P('[Teksts]'));
    ents.push({ text: c.h1Caps ? t.toUpperCase() : t, lvl: 1, page });
  }
  if (tocIdx >= 0) out[tocIdx] = c.toc === false ? '' : (/<w:sdt>[\s\S]*<\/w:sdt>/.exec(TOC_OOXML(c, ents.map(e => ({ ...e, page: c.breaks !== false ? e.page : '' })))) || [''])[0];
  const hide = c.tocNoNum && tocPage ? tocPage : c.titleNoNum ? 1 : 0;
  const footer = /<w:body>([\s\S]*)<\/w:body>/.exec(PAGE_OOXML(c, hide))[1];
  const m = [c.mTop || 2, c.mBottom || 2, c.mLeft || 3, c.mRight || 1.5].map(x => Math.round(x * 567));
  let styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${esc(c.font)}" w:hAnsi="${esc(c.font)}" w:cs="${esc(c.font)}" w:eastAsia="${esc(c.font)}"/><w:sz w:val="${c.size * 2}"/><w:szCs w:val="${c.size * 2}"/><w:lang w:val="lv-LV"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults></w:styles>`;
  let doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${out.join('')}<w:sectPr><w:footerReference w:type="default" r:id="rIdF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${m[0]}" w:right="${m[3]}" w:bottom="${m[1]}" w:left="${m[2]}" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const r = restyleXml(styles, doc, c); styles = r.styles.replace('<w:style w:type="paragraph" w:styleId="Heading1">', '<w:style w:type="paragraph" w:styleId="Heading1">');
  const te = new TextEncoder(), f = (name, s) => ({ name, data: te.encode(s) });
  const ct = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`;
  const drels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdT" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`;
  const settings = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ${W}><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/>${c.breaks === false ? '<w:updateFields w:val="true"/>' : ''}<w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;
  const ftr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}>${footer}</w:ftr>`;
  return { blob: zipWriteAll([f('[Content_Types].xml', ct), f('_rels/.rels', rels), f('word/document.xml', r.doc), f('word/_rels/document.xml.rels', drels), f('word/styles.xml', styles), f('word/settings.xml', settings), f('word/footer1.xml', ftr)]), n: parts.length };
}
async function wordOpenDocx(blob) {
  const u = new Uint8Array(await blob.arrayBuffer()); let b = ''; for (let i = 0; i < u.length; i += 32768) b += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  await Word.run(async ctx => { ctx.application.createDocument(btoa(b)).open(); await ctx.sync(); });
}
async function wordSkeleton(c) {
  const parts = skelParts(c), pt = cm => cm * 28.3465, ls = c.spacing * c.size * 1.15, yr = new Date().getFullYear();
  let ok = true;
  await Word.run(async ctx => {
    const v15 = Office.context.requirements.isSetSupported('WordApi', '1.5');
    if (!v15) try { await wordStylesImport(ctx, c); } catch (e) { console.warn('stilu ienešana', e); }
    const body = ctx.document.body; let last = null, first = true;
    const add = (text, o = {}) => {
      const p = first ? body.insertParagraph(text, 'Start') : last.insertParagraph(text, 'After'); first = false; last = p;
      p.styleBuiltIn = o.h ? HSTYLE[o.h][0] : 'Normal';
      p.font.name = c.font; p.font.size = o.size || c.size; p.font.bold = !!o.b; p.font.italic = false; p.font.color = '#000000';
      p.lineSpacing = ls; p.spaceBefore = o.sb || 0; p.spaceAfter = o.sa || 0; p.firstLineIndent = o.ind ? pt(c.indent) : 0; p.leftIndent = 0;
      p.alignment = o.al || 'Justified'; if (o.caps) p.font.allCaps = true;
      if (o.h) { fmtHeadPara(p, o.h, c); if (o.sb) p.spaceBefore = o.sb; }
      if (o.hc && (c.h1Caps || c.h1Center || c.hCenter)) p.alignment = 'Centered';
      if (o.brk) p.insertBreak('Page', 'Before');
      return p;
    };
    let tocAt = null, afterToc = false;
    for (const part of parts) {
      const t = part.replace(/\.$/, ''), sub = /^\d+\.\d/.test(t), num = /^\d+\./.test(t);
      if (/^titullapa$/i.test(t)) {
        add(S.profile.university || '[Augstskola]', { al: 'Centered' }); add('[Fakultāte / studiju programma]', { al: 'Centered', sa: 120 });
        add(S.profile.name || '[Vārds Uzvārds]', { al: 'Centered', sb: 60 }); add((S.profile.title || '[DARBA NOSAUKUMS]').toUpperCase(), { al: 'Centered', b: true, size: c.h1, sb: 24, sa: 12 });
        add(S.profile.workType || '[Darba veids]', { al: 'Centered', sa: 120 }); add(`Darba vadītājs: ${S.profile.supervisor || '[grāds, vārds, uzvārds]'}`, { al: 'Right' }); add(`Rīga ${yr}`, { al: 'Centered', sb: 120 });
        continue;
      }
      if (/^saturs$/i.test(t)) { afterToc = true; add('SATURS', { al: c.h1Caps ? 'Centered' : 'Left', b: true, size: c.h1, sa: 24, brk: c.breaks }); tocAt = add('', {}); continue; }
      if (/^(anotācija|annotation|abstract|kopsavilkums|summary)$/i.test(t) && !afterToc) { add(t.toUpperCase(), { al: 'Centered', b: true, size: c.h1, sa: 24, brk: c.breaks }); add('[Teksts]', { ind: true }); continue; }
      if (sub) { const l3 = /^\d+\.\d+\.\d/.test(t); const p = add(t, { h: l3 ? 3 : 2, b: true, size: l3 ? (c.h3 || c.h2) : c.h2, al: 'Left', sb: 12, sa: 12 }); if (l3 ? c.h3Italic : c.h2Italic) p.font.italic = true; add('[Teksts]', { ind: true }); continue; }
      add(c.h1Caps ? t.toUpperCase() : t, { h: 1, b: true, size: c.h1, al: c.h1Caps ? 'Centered' : 'Left', sa: 24, brk: c.breaks, sb: c.introTop && /^ievads$/i.test(t) ? c.introTop * 28.3465 : 0 });
      add('[Teksts]', { ind: true });
    }
    await ctx.sync();
    if (tocAt && c.toc !== false) { const ents = parts.map(p => p.replace(/\.$/, '')).filter(t => !/^(titullapa|saturs|anotācija|annotation|abstract|kopsavilkums|summary)$/i.test(t)).map(t => ({ text: /^\d+\.\d/.test(t) ? t : (c.h1Caps ? t.toUpperCase() : t), lvl: /^\d+\.\d+\.\d/.test(t) ? 3 : /^\d+\.\d/.test(t) ? 2 : 1 })); const rg = tocAt.insertOoxml(TOC_OOXML(c, ents), 'Replace'); await ctx.sync(); try { const nums = await tocPageNumbers(ents); if (nums.some(Boolean)) { rg.insertOoxml(TOC_OOXML(c, ents.map((x, i) => ({ ...x, page: nums[i] }))), 'Replace'); await ctx.sync(); } } catch (e) { console.warn('satura lappuses', e); } }
    if (c.pages) await setPageNumbers(ctx, c, c.tocNoNum ? 2 : c.titleNoNum ? 1 : 0);
    if (v15) try { await wordStylesInPlace(ctx, c); } catch (e) { console.warn('stili', e); }
    try { ok = await wordStylesOk(ctx, c); } catch (e) { ok = false; }
  });
  return { n: parts.length, ok };
}
Object.assign(ACT_EXTRA, {
  skelDef() { const t = $('#skel-parts'); if (t) t.value = SKEL_DEF.join('\n'); },
  async wordSkelGo() {
    const ta = $('#skel-parts'); if (ta) { const l = ta.value.split('\n').map(s => s.trim()).filter(Boolean); if (l.length >= 3) { S.settings.fmt = { ...(S.settings.fmt || {}), parts: l, partsOwn: true }; save(); } }
    const c = fmtCfg(); closeModal();
    try { toast('Sagatavo darba sagatavi…'); const sk = skelDocx(c); await wordOpenDocx(sk.blob); track('word_skeleton', { n: sk.n, docx: 1 });
      return openModal({ title: `${ico('check')} Sagatave gatava`, narrow: true, body: `<p class="small"><b>Darba sagatave ir atvērta jaunā Word logā</b> (Document…): Word stili pēc prasībām (${esc(c.font)} ${c.size} pt, virsraksti ${c.h1}/${c.h2} pt), lapas malas, saturs ar lappušu numuriem, lappušu numerācija${c.tocNoNum ? ' (titullapa un saturs bez numura)' : c.titleNoNum ? ' (titullapa bez numura)' : ''}.</p><p class="small" style="margin-top:8px">Saglabā to (File → Save As) un atver tajā WriteVibe paneli. Šo tukšo logu vari aizvērt.</p><p class="small muted" style="margin-top:8px">Ja maini virsrakstus — saturu atjauno ar References → Update Table.</p>`, foot: `<button class="btn primary" data-act="closeModal">Labi</button>` });
    } catch (e) { console.warn('sagatave kā fails', e); }
    try { toast('Sagatavo darba sagatavi…'); const { n, ok } = await wordSkeleton(c); toast(`Sagatave gatava: ${n} daļas`, 'ok'); track('word_skeleton', { n }); wordLastSig = ''; setTimeout(() => wordRefresh(false), 1200);
      const m = [c.mTop, c.mBottom, c.mLeft, c.mRight]; let copied = false;
      if (!ok || m.some(x => x)) { try { toast('Atver noformēto dokumentu…'); await wordStyledCopy(c); copied = true; } catch (e) { console.warn('kopija', e); } }
      openModal({ title: `${ico('check')} Sagatave gatava`, narrow: true, body: `<p class="small">Daļas ir ar Word virsrakstu stiliem, katra galvenā daļa jaunā lapā, ${esc(c.font)} ${c.size} pt, rindstarpa ${c.spacing}.</p><p class="small" style="margin-top:8px"><b>Saturs:</b> ja maini tekstu — References → Update Table.</p>${copied ? `<div class="card" style="margin-top:10px;padding:10px;border-color:var(--accent)"><p class="small"><b>Pilnībā noformētais dokuments ir atvērts jaunā Word logā</b> (Document…): ${!ok ? `Heading 1–3 un Normal stili (${esc(c.font)}, melns, treknraksts)` : 'Word stili'}${m.some(x => x) ? ` un lapas malas (${m.map(x => x || '–').join(' / ')} cm)` : ''}. Saglabā to (File → Save As) un turpini darbu tajā.</p></div>` : !ok ? `<p class="small warn-text" style="margin-top:8px">Word stilus neizdevās pārtaisīt — formatējuma kartītē nospied “Atvērt kopiju ar Word stiliem un lapas malām”.</p>` : ''}<p class="small muted" style="margin-top:8px">Titullapai lappuses numuru parasti nerāda: Insert → Footer → Edit Footer → atzīmē “Different First Page”.</p>`, foot: `<button class="btn primary" data-act="closeModal">Labi</button>` });
    } catch (e) { toast('Word: ' + e.message, 'err'); }
  },
});
