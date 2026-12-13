'use strict';
/* =========================================================
   WriteVibe v5 — akadēmiskā darba panelis
   Dati glabājas tikai šajā pārlūkā (localStorage + IndexedDB)
   un pēc izvēles failā datorā. Nekas netiek sūtīts uz serveri.
   ========================================================= */

/* ---------- Palīgfunkcijas ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const dKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nf = n => Number(n || 0).toLocaleString('lv-LV');
const countWords = t => { t = (t || '').trim(); return t ? t.split(/\s+/).length : 0; };
/* Apstiprinājuma un ievades logi. Word/PowerPoint panelī pārlūka confirm()/prompt() nedarbojas (Office tos bloķē), tāpēc savs logs. */
function askDlg(msg, { input = null, ok = 'Labi', danger = false } = {}) {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'ask-wrap';
    w.innerHTML = `<div class="ask-box" role="dialog" aria-modal="true"><div class="ask-msg"></div>${input !== null ? '<input class="ask-in">' : ''}<div class="ask-acts"><button class="btn ask-no">Atcelt</button><button class="btn ${danger ? 'danger' : 'primary'} ask-yes"></button></div></div>`;
    w.querySelector('.ask-msg').textContent = msg; w.querySelector('.ask-yes').textContent = ok;
    const inp = w.querySelector('.ask-in'); if (inp) inp.value = input;
    const done = v => { w.remove(); document.removeEventListener('keydown', key, true); res(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(inp ? null : false); } else if (e.key === 'Enter' && (inp ? document.activeElement === inp : true)) { e.preventDefault(); e.stopPropagation(); done(inp ? inp.value : true); } };
    w.querySelector('.ask-no').onclick = () => done(inp ? null : false);
    w.querySelector('.ask-yes').onclick = () => done(inp ? inp.value : true);
    w.addEventListener('click', e => { if (e.target === w) done(inp ? null : false); });
    document.addEventListener('keydown', key, true); document.body.appendChild(w);
    setTimeout(() => (inp || w.querySelector('.ask-yes')).focus(), 30);
  });
}
const askOK = msg => askDlg(msg, { ok: /^(dzēst|noņemt|notīrīt|DZĒST)/i.test(msg) ? (/^noņemt/i.test(msg) ? 'Noņemt' : /^notīrīt/i.test(msg) ? 'Notīrīt' : 'Dzēst') : 'Turpināt', danger: /^(dzēst|noņemt|notīrīt)/i.test(msg) });
const askText = (msg, def = '') => askDlg(msg, { input: def ?? '', ok: 'Saglabāt' });
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const fmtDate = v => v ? new Date(v).toLocaleDateString('lv-LV', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const fmtDT = v => v ? new Date(v).toLocaleString('lv-LV', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const isMobile = () => matchMedia('(max-width: 760px)').matches;

function download(content, name, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type: type + ';charset=utf-8' }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
async function copyText(plain, html) {
  if (typeof wordPutMode !== 'undefined' && wordPutMode) return wordInsert(plain, html, wordPutMode);
  try {
    if (html && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]);
    } else await navigator.clipboard.writeText(plain);
    toast('Nokopēts — ielīmē Word vai citur');
  } catch (e) {
    const ta = document.createElement('textarea'); ta.value = plain; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('Nokopēts'); } catch (_) { toast('Neizdevās nokopēt', 'err'); }
    ta.remove();
  }
}
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => rej(new Error('Neizdevās ielādēt bibliotēku (vai ir internets?)'));
    document.head.appendChild(s);
  });
}

/* ---------- Ikonas ---------- */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  check: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  list: '<path d="M10 6h11M10 12h11M10 18h11"/><path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  flame: '<path d="M12 22c4 0 7-3 7-7 0-4-3-6-4-9-1 2-2 3-4 4 0-2-1-4-2-6-1 4-4 6-4 11 0 4 3 7 7 7z"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  zen: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M8.2 13.9 7 23l5-3 5 3-1.2-9.1"/>',
  play: '<path d="m6 4 14 8-14 8z"/>', pause: '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
  sparkle: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/>',
};
const ico = (n, extra = '') => `<svg class="i" viewBox="0 0 24 24" ${extra}>${ICONS[n] || ''}</svg>`;

/* ---------- IndexedDB (lielie dati: dokumenti, faili, kopijas) ---------- */
const idb = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('terminalis', 1);
      r.onupgradeneeded = () => { const d = r.result; ['files', 'docs', 'snapshots'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }); }); };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode); const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req ? req.result : undefined); t.onerror = () => rej(t.error);
    });
  },
  put(s, v) { return this.tx(s, 'readwrite', o => o.put(v)); },
  get(s, id) { return this.tx(s, 'readonly', o => o.get(id)); },
  del(s, id) { return this.tx(s, 'readwrite', o => o.delete(id)); },
  all(s) { return this.tx(s, 'readonly', o => o.getAll()); },
  clear(s) { return this.tx(s, 'readwrite', o => o.clear()); },
};

/* ---------- Noklusējuma dati ---------- */
let KEY = 'terminalis_v5';
const defaultChapters = () => ['Anotācija', 'Ievads', '1. Teorētiskā daļa', '2. Pētījuma metodoloģija', '3. Rezultāti un analīze', 'Secinājumi', 'Priekšlikumi', 'Summary (EN)']
  .map(t => ({ id: uid(), title: t, text: '', goal: 0 }));

const defaultDatabases = () => [
  { name: 'Google Scholar', url: 'https://scholar.google.com/', search: 'https://scholar.google.com/scholar?q={q}', cat: 'Meklētājs', note: 'Plašākais zinātnisko rakstu meklētājs. Pārbaudi, vai raksts ir recenzēts.' },
  { name: 'Semantic Scholar', url: 'https://www.semanticscholar.org/', search: 'https://www.semanticscholar.org/search?q={q}', cat: 'Meklētājs', note: 'Labs citēšanas tīklu un kopsavilkumu skatam.' },
  { name: 'BASE', url: 'https://www.base-search.net/', search: 'https://www.base-search.net/Search/Results?lookfor={q}', cat: 'Meklētājs', note: 'Atvērtās piekļuves repozitoriju meklētājs (arī noslēguma darbi).' },
  { name: 'PubMed', url: 'https://pubmed.ncbi.nlm.nih.gov/', search: 'https://pubmed.ncbi.nlm.nih.gov/?term={q}', cat: 'Nozares datu bāze', note: 'Medicīna, veselība, sports, fizioloģija.' },
  { name: 'ERIC', url: 'https://eric.ed.gov/', search: 'https://eric.ed.gov/?q={q}', cat: 'Nozares datu bāze', note: 'Izglītība un pedagoģija.' },
  { name: 'ScienceDirect', url: 'https://www.sciencedirect.com/', search: 'https://www.sciencedirect.com/search?qs={q}', cat: 'Izdevējs', note: 'Elsevier žurnāli. Pilnteksts bieži pieejams caur augstskolas piekļuvi.' },
  { name: 'SpringerLink', url: 'https://link.springer.com/', search: 'https://link.springer.com/search?query={q}', cat: 'Izdevējs', note: 'Springer grāmatas un žurnāli.' },
  { name: 'EBSCOhost', url: 'https://search.ebscohost.com/', search: '', cat: 'Abonētā datu bāze', note: 'Pieslēdzies caur savas augstskolas bibliotēku (piem., SPORTDiscus, Academic Search).' },
  { name: 'Likumi.lv', url: 'https://likumi.lv/', search: '', cat: 'Latvijas avoti', note: 'Latvijas normatīvie akti — vienmēr pārbaudi spēkā esošo redakciju.' },
].map(d => ({ id: uid(), ...d }));

const defaultChecklist = () => [
  ['Struktūra', 'Titullapa atbilst augstskolas paraugam'],
  ['Struktūra', 'Anotācija latviešu un svešvalodā ar atslēgvārdiem'],
  ['Struktūra', 'Saturs ar pareiziem lappušu numuriem (atjaunots pirms iesniegšanas)'],
  ['Ievads', 'Ievadā ir aktualitāte, mērķis, uzdevumi, objekts, priekšmets, hipotēze/pētījuma jautājums, metodes'],
  ['Ievads', 'Secinājumi atbild uz katru izvirzīto uzdevumu'],
  ['Avoti', 'Avotu skaits atbilst minimālajai prasībai'],
  ['Avoti', 'Visi saraksta avoti ir citēti tekstā un otrādi'],
  ['Avoti', 'Citēšanas stils vienots visā darbā'],
  ['Noformējums', 'Fonts, izmērs, rindstarpa un malas atbilstoši vadlīnijām'],
  ['Noformējums', 'Tabulas un attēli numurēti, ar nosaukumiem un atsaucēm tekstā'],
  ['Noformējums', 'Pielikumi numurēti un minēti tekstā'],
  ['Iesniegšana', 'Darbs pārbaudīts plaģiāta sistēmā / atbilst ētikas prasībām'],
  ['Iesniegšana', 'Vadītājs ir apstiprinājis darba gala versiju'],
].map(([cat, text]) => ({ id: uid(), cat, text, done: false, generic: true }));

const plusDays = n => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(23, 59, 0, 0); return `${dKey(d)}T23:59`; };

const defaultState = () => ({
  version: 5,
  profile: { name: '', workType: 'Bakalaura darbs', title: '', supervisor: '', university: '' },
  settings: {
    deadline: '', deadlineSet: false, deadlineAt: 0, wordGoal: 12000, minSources: 40, foreignMin: 30, recentYears: 10,
    style: 'apa', refLang: 'lv', theme: 'system', editorFont: 'serif', editorSize: 18,
    cheakerUrl: 'https://cadet-tools.github.io/cheaker/',
    showQuotes: true, sound: true, customQuotes: '',
    colors: { light: {}, dark: {} }, radius: 14, colorCSS: '',
    profile: '', workTypeId: 'bakalaura', ai: { provider: '', model: '', models: [] },
  },
  chapters: [], activeChapter: null, scratch: '', scratchHist: [], phrases: [],
  work: { versions: [], status: {}, feedback: [] },
  tasks: [], taskFilter: 'active',
  sources: [], srcSort: 'alpha', srcFilter: '', srcQuery: '',
  databases: defaultDatabases(), searchLog: [],
  guidelines: [], checklist: defaultChecklist(), chkFilter: 'all',
  daily: {}, stats: { totalPomos: 0, bestStreak: 0, tasksDone: 0 }, ach: {},
  pomo: { mode: 'focus', dur: 25, endAt: null, left: null, task: '' },
  radios: [{ id: uid(), name: 'Lofi Girl — lofi hip hop radio', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' }],
  hintsSeen: {}, lastBackup: null, fsName: '', ui: { sideHidden: false },
  account: null, meta: { updatedAt: 0, lastRemote: 0, tomb: {} },
  terms: [], school: null, toolsCustom: [], toolsHidden: [], cleanOpts: null,
});

/* ---------- Stāvoklis ---------- */
let S;
function deepMerge(base, add) {
  if (!add || typeof add !== 'object' || Array.isArray(add)) return add ?? base;
  const out = { ...base };
  for (const k of Object.keys(add)) {
    out[k] = (base && typeof base[k] === 'object' && !Array.isArray(base[k]) && base[k] !== null) ? deepMerge(base[k], add[k]) : add[k];
  }
  return out;
}
function migrateOld(st) {
  // Dati no iepriekšējās versijas (WriteVibe PRO MAX v4.x), ja tā atvērta tajā pašā adresē
  try {
    const draft = localStorage.getItem('bakalaurs_draft_v2');
    if (draft) st.chapters.unshift({ id: uid(), title: 'Melnraksts (no vecās versijas)', text: draft, goal: 0 });
    const sc = localStorage.getItem('bakalaurs_scratchpad'); if (sc) st.scratch = sc;
    const src = JSON.parse(localStorage.getItem('bakalaurs_sources') || '[]');
    src.forEach(s => st.sources.push(blankSource({ type: 'other', title: s.title || '', url: s.url || '', notes: s.note || '' })));
    const td = JSON.parse(localStorage.getItem('bakalaurs_todos') || '[]');
    td.forEach(t => { const hi = t.text.trim().startsWith('!'); st.tasks.push({ id: uid(), text: t.text.replace(/^!\s*/, ''), done: !!t.done, prio: hi ? 'high' : 'med', due: '', chap: '', added: Date.now() }); });
    const set = JSON.parse(localStorage.getItem('bakalaurs_settings') || '{}');
    if (set.deadline) { st.settings.deadline = set.deadline; st.settings.deadlineSet = true; st.settings.deadlineAt = Date.now(); } if (set.goal) st.settings.wordGoal = +set.goal;
    return !!(draft || src.length || td.length);
  } catch (e) { return false; }
}
function load() {
  projInit();
  let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  S = raw ? deepMerge(defaultState(), raw) : defaultState();
  applyGlobal(S);
  // agrāk termiņš tika uzlikts automātiski (+60 dienas) — tagad to iestata pats lietotājs
  normDeadline(S);
  // sasniegumi agrāk bija kopīgi visiem darbiem — pārrēķina tikai pēc šī darba datiem (bez paziņojumiem)
  S.meta = S.meta || { updatedAt: 0, lastRemote: 0, tomb: {} };
  if (!S.meta.achV) { const old = S.ach || {}; S.ach = {}; ACH.forEach(([id, , fn]) => { try { if (fn()) S.ach[id] = old[id] || Date.now(); } catch (e) { } }); S.meta.achV = 2; }
  if (!raw && KEY === BASE_KEY && migrateOld(S)) setTimeout(() => toast('Ielādēti dati no iepriekšējās paneļa versijas'), 800);
}
let saveFailed = false;
const persist = debounce(() => {
  if (noPersist) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); saveFailed = false; }
  catch (e) { saveFailed = true; toast('Pārlūka atmiņa ir pilna! Lejupielādē kopiju (Iestatījumi → Dati).', 'err'); }
  setSaving(false); writeFsSoon();
}, 450);
function save() { markChanged(); setSaving(true); persist(); }
function setSaving(b) {
  const dot = $('#save-dot'); if (dot) dot.classList.toggle('busy', b);
  updateSavePill();
}

/* ---------- Ikdienas statistika ---------- */
const lastVersion = () => (S.work.versions || [])[0] || null;
const totalWords = () => { const v = lastVersion(); return v ? (v.mainWords || v.words || 0) : 0; };
function today() {
  const k = dKey();
  if (!S.daily[k]) {
    S.daily[k] = { start: totalWords(), written: 0, pomos: 0, focus: 0 };
    const keys = Object.keys(S.daily).sort(); while (keys.length > 150) delete S.daily[keys.shift()];
  }
  return S.daily[k];
}
function trackWords() { const d = today();
  // pirmā ieliktā versija nav šodien uzrakstīts teksts
  const vs = S.work.versions || [], first = vs[vs.length - 1]; if (first && !d.fixed && dKey(new Date(first.at)) === dKey() && d.start < (first.mainWords || first.words || 0)) { d.start = first.mainWords || first.words || 0; d.fixed = 1; } d.written = Math.max(0, totalWords() - d.start); }
function streak() {
  const act = k => { const x = S.daily[k]; return x && (x.written > 0 || x.pomos > 0); };
  const d = new Date(); let n = 0;
  if (!act(dKey(d))) d.setDate(d.getDate() - 1);
  while (act(dKey(d))) { n++; d.setDate(d.getDate() - 1); }
  if (n > (S.stats.bestStreak || 0)) S.stats.bestStreak = n;
  return n;
}
// Vecās versijas pašas uzlika termiņu “šodiena + 60 d. 23:59” un sinhronizācijā to pārbīdīja uz priekšu.
// Derīgs ir tikai lietotāja iestatītais termiņš (deadlineAt = kad iestatīts).
function normDeadline(st) {
  const s = st.settings || (st.settings = {});
  if (typeof s.deadlineAt !== 'number' || (!s.deadlineAt && s.deadline)) {
    if (!s.deadlineSet || /T23:59$/.test(s.deadline || '') || typeof s.deadlineAt !== 'number') { s.deadline = ''; s.deadlineSet = false; }
    s.deadlineAt = s.deadlineAt || 0;
  }
  if (!s.deadlineSet) s.deadline = '';
}
function setDeadlineValue(v) { S.settings.deadline = v || ''; S.settings.deadlineSet = !!v; S.settings.deadlineAt = Date.now(); }
function deadlineInfo() {
  const ms = S.settings.deadline ? new Date(S.settings.deadline).getTime() - Date.now() : NaN;
  return { ms, valid: !isNaN(ms), daysLeft: Math.max(1, Math.ceil(ms / 864e5)) };
}
function quota() {
  const d = today(), goal = +S.settings.wordGoal || 0, di = deadlineInfo();
  const remainStart = Math.max(0, goal - d.start);
  const perDay = !di.valid ? 0 : di.ms > 0 ? Math.ceil(remainStart / di.daysLeft) : remainStart;
  return { perDay, left: Math.max(0, perDay - d.written), done: d.written };
}

/* ---------- UI pamati: toast, modālis ---------- */
function toast(msg, type = '') {
  if (!type && /^🏆/.test(msg)) { type = 'ach'; msg = msg.replace(/^🏆\s*/, ''); }
  if (!type && /…$/.test(msg)) type = 'info';
  const busy = type === 'info' && /…$/.test(msg);
  const t = document.createElement('div'); t.className = 'toast ' + type + (busy ? ' busy' : ''); t.setAttribute('role', type === 'err' ? 'alert' : 'status');
  t.innerHTML = `<span class="t-ico">${ico(type === 'err' ? 'alert' : type === 'ach' ? 'award' : type === 'info' ? (busy ? 'refresh' : 'info') : 'check')}</span><span class="t-msg">${esc(msg)}</span><button class="t-x" aria-label="Aizvērt">${ico('x')}</button>`;
  const box = $('#toasts'); box.appendChild(t); while (box.children.length > 4) box.firstChild.remove();
  const close = () => { if (!t.isConnected) return; t.classList.add('out'); setTimeout(() => t.remove(), 230); };
  t.addEventListener('click', close); setTimeout(close, type === 'err' ? 6000 : 3200);
}
function openModal({ title, body, foot = '', narrow = false }) {
  $('#modal-title').innerHTML = title; $('#modal-body').innerHTML = body; $('#modal-foot').innerHTML = foot;
  $('#modal-foot').style.display = foot ? '' : 'none';
  $('#modal-box').classList.toggle('narrow', narrow);
  $('#modal').classList.add('on'); document.body.style.overflow = 'hidden';
}
function closeModal() { $('#modal').classList.remove('on'); document.body.style.overflow = ''; $('#modal-body').innerHTML = ''; }
const hint = (page, title, body) => {
  const open = !S.hintsSeen[page]; if (open) { S.hintsSeen[page] = 1; save(); }
  return `<details class="hint" ${open ? 'open' : ''}><summary>${ico('info')} ${title}</summary><div class="hint-body">${body}</div></details>`;
};
const warnBox = html => `<div class="warn-box">${ico('alert')}<div>${html}</div></div>`;
const empty = html => `<div class="empty">${html}</div>`;

/* ---------- Tēma ---------- */
function applyTheme() {
  let t = S.settings.theme; if (t === 'system') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  const dark = t === 'dark';
  $('#theme-ico').innerHTML = ico(dark ? 'sun' : 'moon'); $('#theme-btn-top').innerHTML = ico(dark ? 'sun' : 'moon');
  $('#theme-label').textContent = dark ? 'Gaišais režīms' : 'Tumšais režīms';
  document.querySelector('meta[name=theme-color]').content = dark ? '#151920' : '#0f766e';
  applyColors();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (S.settings.theme === 'system') applyTheme(); });

/* ---------- Navigācija ---------- */
const NAV = [
  { group: 'Darbs', items: [['parskats', 'Pārskats', 'home'], ['darbi', 'Mani darbi', 'swap'], ['darbs', 'Mans darbs', 'pen'], ['uzdevumi', 'Uzdevumi', 'check'], ['fokuss', 'Fokuss', 'timer'], ['aizstavesana', 'Aizstāvēšana', 'award'], ['riki', 'Rīki', 'sparkle']] },
  { group: 'Avoti', items: [['avoti', 'Avotu bibliotēka', 'book'], ['parbaude', 'Avotu pārbaude', 'shield'], ['datubazes', 'Datu bāzes', 'database']] },
  { group: 'Vadlīnijas', items: [['struktura', 'Struktūras paraugi', 'target'], ['vadlinijas', 'Vadlīniju izvilkums', 'file'], ['prasibas', 'Prasību saraksts', 'list']] },
  { group: 'Sistēma', items: [['iestatijumi', 'Iestatījumi un dati', 'settings'], ['palidziba', 'Palīdzība', 'help'], ['instalet', 'Instalēt lietotni', 'download'], ['par', 'Par rīku', 'info'], ['privatums', 'Privātuma politika', 'shield']] },
];
const PAGE_TITLES = Object.fromEntries(NAV.flatMap(g => g.items.map(i => [i[0], i[1]])));
let current = 'parskats';
function navCounts() {
  return {
    uzdevumi: S.tasks.filter(t => !t.done).length || '',
    avoti: S.sources.length || '',
    prasibas: S.checklist.filter(c => !c.done).length || '',
    vadlinijas: S.guidelines.length || '',
  };
}
function renderNav() {
  const c = navCounts();
  $('#nav').innerHTML = NAV.map(g => `<div class="nav-group"><div class="nav-label">${g.group}</div>${g.items.map(([id, label, ic]) =>
    `<a href="#${id}" class="nav-item ${id === current ? 'active' : ''}" data-go="${id}" title="${label}">${ico(ic)}<span>${label}</span>${c[id] ? `<span class="count">${c[id]}</span>` : ''}</a>`).join('')}</div>`).join('');
  const bottom = [['parskats', 'Pārskats', 'home'], ['darbs', 'Darbs', 'pen'], ['avoti', 'Avoti', 'book'], ['fokuss', 'Fokuss', 'timer']];
  $('#bottom-nav').innerHTML = bottom.map(([id, l, ic]) => `<button class="${id === current ? 'active' : ''}" data-go="${id}">${ico(ic)}${l}</button>`).join('')
    + `<button data-act="openNav">${ico('menu')}Vairāk</button>`;
}
function go(page) { if (location.hash.slice(1) !== page) location.hash = page; else render(); }
function render() {
  let p = location.hash.slice(1) || 'parskats'; if (p === 'rakstisana') p = 'darbs';
  current = PAGES[p] ? p : 'parskats';
  renderNav();
  $('#top-title').innerHTML = (typeof PROJ !== 'undefined' && PROJ?.list.length > 1 ? `<i class="pj-dot" style="background:${curProj().color};display:inline-block;margin-right:8px" title="${esc(curProj().title)}"></i>` : '') + esc(PAGE_TITLES[current] || 'WriteVibe');
  const main = $('#main');
  main.innerHTML = syncStripHTML() + PAGES[current].render() + footerHTML();
  PAGES[current].mount?.(); trackPage();
  window.scrollTo(0, 0);
}
function refresh() { const y = window.scrollY; renderNav(); $('#main').innerHTML = syncStripHTML() + PAGES[current].render() + footerHTML(); PAGES[current].mount?.(); window.scrollTo(0, y); }

/* ---------- Motivācija ---------- */
const QUOTES = [
  'Katra uzrakstītā lapa ir solis tuvāk diplomam.',
  'Grūtākais ir sākt. Uzraksti vienu teikumu — nākamais nāks vieglāk.',
  'Konsekvence pārspēj intensitāti. Mazliet katru dienu.',
  'Slikts melnraksts ir labāks par perfektu tukšu lapu.',
  'Tu nerediģē to, kas nav uzrakstīts. Vispirms raksti, tad slīpē.',
  'Izslēdz paziņojumus. Šīs 25 minūtes pieder tikai darbam.',
  'Lieli darbi sastāv no maziem, pabeigtiem gabaliņiem.',
  'Nav jābūt iedvesmotam, lai sāktu. Iedvesma atnāk darba laikā.',
  'Viena rindkopa šodien ir labāka par nodaļu “kādreiz”.',
  'Avots, kas pierakstīts uzreiz, ietaupa stundu meklēšanas vēlāk.',
  'Tavs vadītājs gaida progresu, nevis perfekciju.',
  'Atpūta ir daļa no darba. Pauzē smadzenes turpina strādāt.',
  'Raksti tā, it kā skaidrotu draugam. Tad pārveido akadēmiskā valodā.',
  'Šodienas mērķis ir tikai šodienas mērķis. Ar to pietiek.',
  'Katrs pabeigts uzdevums ir mazs gandarījums. Atzīmē to!',
  'Kad iestrēgsti — pāriet uz citu nodaļu. Darbs nav jāraksta pēc kārtas.',
  'Pirms aizej, pieraksti nākamo soli. Rīt sākt būs vieglāk.',
  'Secinājumi rodas no rezultātiem, nevis no cerībām. Paļaujies uz datiem.',
  'Neviens nav uzrakstījis darbu vienā vakarā bez sekām. Tu esi gudrāks.',
  'Sērija aug katru dienu, kad kaut ko izdari. Neļauj tai pārtrūkt!',
  'Pārbaudīts avots ir drošs avots. Viena minūte pārbaudei — mierīgs prāts aizstāvēšanā.',
  'Tu jau esi tālāk, nekā biji vakar.',
];
const allQuotes = () => QUOTES.concat((S.settings.customQuotes || '').split('\n').map(s => s.trim()).filter(Boolean));
let quoteIdx = Math.floor(Math.random() * QUOTES.length);

/* ---------- Sasniegumi ---------- */
const ACH = [
  ['w100', 'Pirmie 100 vārdi', () => totalWords() >= 100],
  ['w1000', '1 000 vārdu', () => totalWords() >= 1000],
  ['w5000', '5 000 vārdu', () => totalWords() >= 5000],
  ['goal', 'Vārdu mērķis sasniegts', () => totalWords() >= (+S.settings.wordGoal || Infinity)],
  ['s3', '3 dienu sērija', () => (S.stats.bestStreak || 0) >= 3],
  ['s7', '7 dienu sērija', () => (S.stats.bestStreak || 0) >= 7],
  ['src10', '10 avoti', () => S.sources.length >= 10],
  ['srcMin', 'Avotu minimums', () => S.sources.length >= (+S.settings.minSources || Infinity)],
  ['p10', '10 fokusa sesijas', () => (S.stats.totalPomos || 0) >= 10],
  ['t10', '10 paveikti uzdevumi', () => (S.stats.tasksDone || 0) >= 10],
  ['chk', 'Visas prasības izpildītas', () => S.checklist.length > 0 && S.checklist.every(c => c.done)],
];
const checkAch = debounce(() => {
  streak();
  ACH.forEach(([id, name, fn]) => { if (!S.ach[id] && fn()) { S.ach[id] = Date.now(); toast('🏆 Sasniegums: ' + name); save(); } });
}, 1200);

/* =========================================================
   LAPA: Pārskats
   ========================================================= */
function greet() { const h = new Date().getHours(); return h < 11 ? 'Labrīt' : h < 18 ? 'Labdien' : 'Labvakar'; }
const PAGES = {};
const ACT_EXTRA = {};
const CHANGE_EXTRA = {};
const APP_VERSION = '6.27';
function footerHTML() {
  return `<footer class="app-foot">
    <div class="foot-brand"><span class="foot-logo">${$('.brand-mark')?.innerHTML || 'T'}</span><div><b>WriteVibe</b> <span class="muted">v${APP_VERSION}</span><div class="muted small">Akadēmiskā darba panelis</div></div></div>
    <nav class="foot-links"><a href="#par" data-go="par">Par rīku</a><a href="#privatums" data-go="privatums">Privātuma politika</a><a href="#palidziba" data-go="palidziba">Palīdzība</a><a href="#instalet" data-go="instalet">Instalēt</a></nav>
    <div class="foot-copy muted small">© ${new Date().getFullYear()} CADET.LV · ${S.account ? 'Dati glabājas šajā ierīcē un tavā Google Drive' : 'Dati glabājas tikai tavā pārlūkā'}</div>
  </footer>`;
}
PAGES.parskats = {
  render() {
    const tw = totalWords(), goal = +S.settings.wordGoal || 0, pct = goal ? Math.min(100, Math.round(tw / goal * 100)) : 0;
    const q = quota(), st = streak(), td = today();
    const srcN = S.sources.length, minS = +S.settings.minSources || 0;
    const cl = S.checklist, cDone = cl.filter(c => c.done).length;
    const prioW = { high: 0, med: 1, low: 2 };
    const tasks = S.tasks.filter(t => !t.done).sort((a, b) => prioW[a.prio] - prioW[b.prio] || (a.due || '9').localeCompare(b.due || '9')).slice(0, 5);
    const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); const k = dKey(d); return { k, d, w: (S.daily[k] || {}).written || 0 }; });
    const maxW = Math.max(50, ...days.map(x => x.w));
    const backupOld = !S.account && (!S.lastBackup || Date.now() - S.lastBackup > 7 * 864e5) && tw > 200;
    const quotes = allQuotes();
    const p = S.profile;
    return `
    <div class="page-head"><div><h1>${greet()}${p.name ? ', ' + esc(p.name.split(' ')[0]) : ''}!</h1>
      <p>${p.title ? esc(p.workType) + ': <b>' + esc(p.title) + '</b>' : 'Ieraksti darba nosaukumu un termiņu sadaļā <a href="#iestatijumi" data-go="iestatijumi" data-focus="Darbs un profils">Iestatījumi</a>.'}</p></div>
      <div class="head-actions"><button class="btn primary" data-go="darbs">${ico('upload')} Ielikt darbu</button><button class="btn" data-go="fokuss">${ico('timer')} Sākt fokusu</button><button class="btn" data-act="openNotes">💡 Piezīmes${S.scratch ? '' : ''}</button></div></div>
    ${backupOld ? warnBox(`Tu sen neesi veidojis datu kopiju. Dati glabājas tikai šajā pārlūkā — ja notīrīsi pārlūka datus, tie pazudīs. <button class="btn sm" data-act="exportAll" style="margin-left:6px">${ico('download')} Lejupielādēt kopiju</button>`) : ''}
    <div class="grid dash">
      <section class="card hero span-8">
        <div>
          <div class="muted small" style="font-weight:600;text-transform:uppercase;letter-spacing:.7px">${deadlineInfo().valid ? `Līdz termiņam · ${esc(new Date(S.settings.deadline).toLocaleString('lv-LV', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))} <button class="btn sm ghost" data-act="setDeadline" style="margin-left:4px;text-transform:none;letter-spacing:0">${ico('pen', 'style="width:13px;height:13px"')} mainīt</button>` : 'Darba iesniegšanas termiņš'}</div>
          <div class="countdown" id="countdown">${countdownHTML()}</div>
          <p style="margin-top:14px">${lastVersion() ? `${q.perDay ? `Šodienas temps: <b>${nf(q.perDay)} vārdi</b> · ` : ''}pieaugums <b>${nf(q.done)}</b>${!q.perDay ? '' : q.left ? ` · vēl <b>${nf(q.left)}</b>` : ' · <span class="chip ok">šodienas mērķis izpildīts ✓</span>'}<br><span class="muted small">Pēdējā versija: ${esc(lastVersion().name)} · ${fmtDT(lastVersion().at)}</span>` : `Progress tiek skaitīts no tava darba faila. <a href="#darbs" data-go="darbs">Ieliec darbu</a>, lai redzētu vārdu skaitu un tempu.`}</p>
        </div>
        <div class="ring" style="--p:${pct}"><div><div><b>${pct}%</b><span>${nf(tw)} / ${nf(goal)}<br>vārdi</span></div></div></div>
      </section>
      <section class="card span-4">
        <div class="card-head"><h2>${ico('sparkle')} Motivācija</h2>${S.settings.showQuotes ? `<button class="btn sm ghost" data-act="nextQuote">Nākamā</button>` : ''}</div>
        <p class="quote" id="quote">“${esc(quotes[quoteIdx % quotes.length])}”</p>
        <div class="row" style="margin-top:12px"><span class="chip warn">${ico('flame', 'style="width:14px;height:14px"')} ${st} ${st === 1 ? 'diena' : 'dienas'} pēc kārtas</span><span class="chip">Labākā: ${S.stats.bestStreak || 0}</span></div>
      </section>
      ${statCard('Šodien pieaudzis', nf(td.written), 'vārdi', q.perDay ? Math.min(100, td.written / q.perDay * 100) : 0, 'pen')}
      ${statCard('Fokuss šodien', td.focus || 0, `min · ${td.pomos || 0} sesijas`, Math.min(100, (td.focus || 0) / 120 * 100), 'timer')}
      ${statCard('Avoti', srcN, `/ ${minS} min.`, minS ? Math.min(100, srcN / minS * 100) : 0, 'book', srcN < minS)}
      ${statCard('Prasības izpildītas', cDone, `/ ${cl.length}`, cl.length ? cDone / cl.length * 100 : 0, 'list')}
      <section class="card span-6">
        <div class="card-head"><h2>${ico('check')} Nākamie uzdevumi</h2><a href="#uzdevumi" data-go="uzdevumi" class="btn sm ghost">Visi</a></div>
        <div class="list">${tasks.length ? tasks.map(taskItem).join('') : empty('Nav aktīvu uzdevumu. <a href="#uzdevumi" data-go="uzdevumi">Pievieno pirmo</a>.')}</div>
      </section>
      <section class="card span-6">
        <div class="card-head"><h2>${ico('target')} Vārdu pieaugums — 14 dienas</h2><span class="muted small">Kopā: ${nf(days.reduce((a, b) => a + b.w, 0))}</span></div>
        <div class="bars">${days.map((x, i) => `<div class="b ${i === 13 ? 'today' : ''}" title="${x.d.toLocaleDateString('lv-LV')}: ${x.w} vārdi"><i style="height:${Math.round(x.w / maxW * 100)}%"></i><span>${x.d.getDate()}</span></div>`).join('')}</div>
      </section>
      ${schoolShortcutsHTML()}
      <section class="card span-12">
        <div class="card-head"><h2>${ico('award')} Sasniegumi</h2><span class="muted small">${Object.keys(S.ach).length} / ${ACH.length}</span></div>
        <div class="badges">${ACH.map(([id, name]) => `<span class="badge-ach ${S.ach[id] ? 'on' : ''}" title="${S.ach[id] ? 'Iegūts ' + fmtDate(S.ach[id]) : 'Vēl nav iegūts'}">${ico('award', 'style="width:15px;height:15px"')} ${name}</span>`).join('')}</div>
      </section>
    </div>`;
  },
};
function statCard(label, value, unit, pct, ic, warn) {
  return `<section class="card span-3 stat"><div class="label">${ico(ic, 'style="width:15px;height:15px"')} ${label}</div><div class="value">${value} <small>${unit}</small></div><div class="progress ${warn ? 'amber' : ''}"><i style="width:${Math.round(pct)}%"></i></div></section>`;
}
function countdownHTML() {
  const { ms, valid } = deadlineInfo();
  if (!valid) return `<div class="dl-set"><p class="muted" style="margin:0 0 8px">Termiņš vēl nav iestatīts. Ieraksti savu iesniegšanas datumu un laiku — tad redzēsi atpakaļskaitīšanu un dienas tempu.</p><div class="dl-row"><label class="f">Datums un laiks<input type="datetime-local" id="dl-in"></label><button class="btn primary" data-act="saveDeadline">${ico('check')} Saglabāt termiņu</button></div></div>`;
  if (ms <= 0) return '<span class="chip err" style="font-size:15px;padding:6px 12px">Termiņš ir pienācis!</span>';
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4), s = Math.floor(ms % 6e4 / 1e3);
  return [[d, 'dienas'], [h, 'stundas'], [m, 'minūtes'], [s, 'sekundes']].map(([v, l]) => `<div class="cd"><b>${pad(v)}</b><span>${l}</span></div>`).join('');
}

/* ---------- Akadēmiskās frāzes (kopēšanai rakstot Word) ---------- */
const PHRASES = {
  'Ievadam / aktualitātei': ['Pētījuma aktualitāti nosaka tas, ka ', 'Pēdējos gados arvien lielāka uzmanība tiek pievērsta ', 'Līdz šim šis jautājums nav pietiekami pētīts ', 'Darba mērķis ir ', 'Mērķa sasniegšanai izvirzīti šādi uzdevumi: '],
  'Atsaucei uz autoriem': ['Kā norāda ', 'Pēc autora domām, ', 'Līdzīgu viedokli pauž ', 'Pētījumos konstatēts, ka ', 'Vairāki autori uzsver, ka '],
  'Salīdzināšanai': ['Turpretī ', 'Līdzīgi kā ', 'Atšķirībā no ', 'Savukārt ', 'Salīdzinājumā ar '],
  'Analīzei': ['Iegūtie rezultāti liecina, ka ', 'Datu analīze parāda, ka ', 'Kā redzams tabulā, ', 'Būtiski atzīmēt, ka ', 'Šo rezultātu var skaidrot ar to, ka '],
  'Pārejām': ['Turklāt ', 'Vienlaikus ', 'Tādējādi ', 'No otras puses, ', 'Ņemot vērā iepriekš minēto, '],
  'Secinājumiem': ['No iepriekš minētā var secināt, ka ', 'Pētījuma ietvaros tika konstatēts, ka ', 'Rezultāti apstiprina izvirzīto hipotēzi, jo ', 'Apkopojot iegūtos datus, ', 'Turpmākajos pētījumos ieteicams '],
  'Ierobežojumiem': ['Pētījuma ierobežojums ir ', 'Rezultāti jāinterpretē piesardzīgi, jo ', 'Izlases lielums neļauj vispārināt '],
};
const fileSafe = s => s.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 60) || 'Darbs';

/* =========================================================
   LAPA: Uzdevumi
   ========================================================= */
const PRIO = { high: ['Augsta', 'err'], med: ['Vidēja', 'warn'], low: ['Zema', ''] };
function taskItem(t) {
  const overdue = t.due && !t.done && t.due < dKey();
  const chap = t.chap ? { title: (S.chapters.find(c => c.id === t.chap) || {}).title || t.chap } : null;
  return `<div class="item prio-${t.prio} ${t.done ? 'done' : ''}">
    <input type="checkbox" ${t.done ? 'checked' : ''} data-act="toggleTask" data-id="${t.id}" aria-label="Atzīmēt kā izdarītu" style="margin-top:3px">
    <div class="body"><div class="title">${esc(t.text)}</div><div class="meta"><span class="chip ${PRIO[t.prio][1]}">${PRIO[t.prio][0]}</span>${t.due ? `<span class="chip ${overdue ? 'err' : ''}">${overdue ? 'Nokavēts · ' : ''}${fmtDate(t.due)}</span>` : ''}${chap ? `<span>${esc(chap.title)}</span>` : ''}</div></div>
    <div class="acts"><button class="btn sm ghost icon" data-act="editTask" data-id="${t.id}" title="Labot">${ico('pen')}</button><button class="btn sm ghost icon danger" data-act="delTask" data-id="${t.id}" title="Dzēst">${ico('trash')}</button></div></div>`;
}
PAGES.uzdevumi = {
  render() {
    const prioW = { high: 0, med: 1, low: 2 };
    let list = S.tasks.slice();
    if (S.taskFilter === 'active') list = list.filter(t => !t.done); else if (S.taskFilter === 'done') list = list.filter(t => t.done);
    list.sort((a, b) => (a.done - b.done) || prioW[a.prio] - prioW[b.prio] || (a.due || '9').localeCompare(b.due || '9'));
    const act = S.tasks.filter(t => !t.done).length, done = S.tasks.length - act;
    return `
    <div class="page-head"><div><h1>Uzdevumi</h1><p>${act} aktīvi · ${done} paveikti</p></div>
      <div class="head-actions">${done ? `<button class="btn danger" data-act="clearDone">${ico('trash')} Notīrīt paveiktos</button>` : ''}</div></div>
    ${hint('uzdevumi', 'Kā lietot uzdevumus', `<ul><li>Sadali lielo darbu mazos, konkrētos soļos: “Uzrakstīt 1.2. apakšnodaļu”, “Atrast 5 avotus par …”.</li>
      <li>Norādi <b>prioritāti</b> un pēc vajadzības <b>termiņu</b> — nokavētie tiks iezīmēti sarkanā krāsā. Svarīgākie redzami arī Pārskatā.</li>
      <li>Ātrais veids: sāc tekstu ar <b>!</b> — uzdevums automātiski saņems augstu prioritāti.</li></ul>`)}
    <div class="card" style="margin-bottom:16px">
      <div class="form-grid task-grid">
        <label class="f">Uzdevums<input id="t-text" placeholder="Piem., Uzrakstīt secinājumus"></label>
        <label class="f">Prioritāte<select id="t-prio"><option value="high">Augsta</option><option value="med" selected>Vidēja</option><option value="low">Zema</option></select></label>
        <label class="f">Termiņš<input type="date" id="t-due"></label>
        <label class="f">Nodaļa<select id="t-chap"><option value="">—</option>${workChapters().map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
        <button class="btn primary" data-act="addTask">${ico('plus')} Pievienot</button>
      </div></div>
    <div class="row" style="margin-bottom:12px"><div class="seg">${[['active', 'Aktīvie'], ['all', 'Visi'], ['done', 'Paveiktie']].map(([k, l]) => `<button class="${S.taskFilter === k ? 'on' : ''}" data-act="taskFilter" data-k="${k}">${l}</button>`).join('')}</div></div>
    <div class="list">${list.length ? list.map(taskItem).join('') : empty('Šeit vēl nav uzdevumu.')}</div>`;
  },
  mount() { $('#t-text').addEventListener('keydown', e => { if (e.key === 'Enter') ACT.addTask(); }); },
};

/* =========================================================
   LAPA: Fokuss (Pomodoro + radio)
   ========================================================= */
const pomoLeft = () => { const p = S.pomo; return p.endAt ? Math.max(0, Math.ceil((p.endAt - Date.now()) / 1000)) : (p.left ?? p.dur * 60); };
const fmtTime = s => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
PAGES.fokuss = {
  render() {
    const p = S.pomo, td = today(), run = !!p.endAt;
    const isBreak = p.mode === 'break';
    return `
    <div class="page-head"><div><h1>Fokuss</h1><p>Strādā īsos, koncentrētos posmos ar pauzēm.</p></div></div>
    ${hint('fokuss', 'Kā darbojas fokusa taimeris', `<ol><li>Izvēlies, <b>pie kā strādāsi</b>, un ilgumu (25 min ir klasika, 50–90 min dziļajam darbam).</li>
      <li>Nospied <b>Sākt</b>. Taimeris darbojas arī tad, ja pārej uz citu sadaļu — laiks redzams sānu joslā.</li>
      <li>Kad laiks beidzas, atskanēs signāls. Pēc tam paņem <b>pauzi</b> (5 min). Pēc 4 sesijām — garāku (15 min).</li>
      <li>Katra pabeigta sesija tiek ieskaitīta dienas statistikā un sērijā.</li></ol>`)}
    <div class="grid dash">
      <section class="card span-8" style="text-align:center;padding:28px 18px">
        <div class="seg" style="margin-bottom:18px">${[['focus', 'Fokuss'], ['break', 'Pauze']].map(([k, l]) => `<button class="${p.mode === k ? 'on' : ''}" data-act="pomoMode" data-k="${k}">${l}</button>`).join('')}</div>
        <div class="timer ${isBreak ? 'break' : ''}" id="timer">${fmtTime(pomoLeft())}</div>
        <p class="muted" style="margin:6px 0 18px">${p.task ? 'Strādāju pie: <b style="color:var(--text)">' + esc(p.task) + '</b>' : (isBreak ? 'Atpūties, izstaipies, iedzer ūdeni.' : 'Izvēlies uzdevumu zemāk (nav obligāti).')}</p>
        <div class="row" style="justify-content:center;margin-bottom:16px">
          ${run ? `<button class="btn primary" data-act="pomoPause" style="min-width:130px">${ico('pause')} Pauzēt</button>` : `<button class="btn primary" data-act="pomoStart" style="min-width:130px">${ico('play')} ${p.left != null ? 'Turpināt' : 'Sākt'}</button>`}
          <button class="btn" data-act="pomoReset">${ico('refresh')} Atiestatīt</button></div>
        <div class="row" style="justify-content:center">
          ${(isBreak ? [5, 10, 15] : [25, 50, 90]).map(m => `<button class="btn sm ${p.dur === m ? 'primary' : ''}" data-act="pomoSet" data-m="${m}">${m} min</button>`).join('')}
          <label class="row nowrap small muted" style="gap:6px">Cits: <input type="number" id="pomo-custom" min="1" max="240" placeholder="min" style="width:80px;padding:5px 8px"></label>
          <button class="btn sm" data-act="pomoCustom">Iestatīt</button></div>
        <hr class="sep">
        <label class="f" style="max-width:480px;margin:0 auto;text-align:left">Pie kā strādāju
          <select id="pomo-task"><option value="">— nav izvēlēts —</option>${S.tasks.filter(t => !t.done).map(t => `<option ${p.task === t.text ? 'selected' : ''}>${esc(t.text)}</option>`).join('')}${workChapters().map(c => `<option ${p.task === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      </section>
      <section class="card span-4 stack">
        <div class="card-head"><h2>${ico('target')} Šodien</h2></div>
        <div class="grid cols-2"><div class="stat"><div class="label">Sesijas</div><div class="value">${td.pomos || 0}</div></div><div class="stat"><div class="label">Minūtes</div><div class="value">${td.focus || 0}</div></div></div>
        <div class="muted small">Kopā visas sesijas: <b>${S.stats.totalPomos || 0}</b></div>
        <hr class="sep">
        <div class="row"><label class="row nowrap" style="flex:1"><input type="checkbox" data-bind="settings.sound" ${S.settings.sound ? 'checked' : ''}> Skaņas signāls beigās</label><button class="btn sm" data-act="soundTest">${ico('music')} Pārbaudīt skaņu</button></div>
        ${notifCardHTML()}
      </section>
      <section class="card span-12">
        <div class="card-head"><h2>${ico('music')} Fona mūzika</h2><span class="muted small">Atveras atsevišķā logā</span></div>
        <div class="list">${S.radios.map(r => `<div class="item"><div class="body"><div class="title">${esc(r.name)}</div><div class="meta">${esc(r.url)}</div></div><div class="acts"><button class="btn sm primary" data-act="openRadio" data-id="${r.id}">${ico('play')} Atvērt</button><button class="btn sm ghost icon danger" data-act="delRadio" data-id="${r.id}" title="Dzēst">${ico('trash')}</button></div></div>`).join('')}</div>
        <div class="form-grid" style="margin-top:12px;grid-template-columns:1fr 2fr auto;align-items:end"><label class="f">Nosaukums<input id="r-name" placeholder="Piem., Klasiskā mūzika"></label><label class="f">Saite (YouTube, Spotify u. c.)<input id="r-url" placeholder="https://"></label><button class="btn" data-act="addRadio">${ico('plus')} Pievienot</button></div>
      </section>
    </div>`;
  },
  mount() { $('#pomo-task').addEventListener('change', e => { S.pomo.task = e.target.value; save(); }); },
};
let audioCtx = null;
function getAudio() { try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { } return audioCtx; }
// iPhone atļauj skaņu tikai pēc pieskāriena — “atslēdz” audio pirmajā pieskārienā
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, function unlock() { const c = getAudio(); if (c) { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } document.removeEventListener(ev, unlock, true); }, { capture: true, once: true }));
function beep(force) {
  if (!S.settings.sound && !force) return;
  try {
    const ctx = getAudio(); if (!ctx) return;
    [0, .28, .56].forEach((t, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = [660, 880, 990][i]; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(.25, ctx.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + t + .25); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + .3); });
  } catch (e) { }
}
function pomoFinish() {
  const p = S.pomo, wasFocus = p.mode === 'focus';
  p.endAt = null; p.left = null;
  if (wasFocus) { const d = today(); d.pomos = (d.pomos || 0) + 1; d.focus = (d.focus || 0) + p.dur; S.stats.totalPomos = (S.stats.totalPomos || 0) + 1; p.mode = 'break'; p.dur = d.pomos % 4 === 0 ? 15 : 5; }
  else { p.mode = 'focus'; p.dur = 25; }
  save(); beep(); checkAch(); if (wasFocus) track('pomo_done', { minutes: p.dur || 0 });
  const msg = wasFocus ? 'Fokusa sesija pabeigta! Laiks pauzei.' : 'Pauze beigusies. Atpakaļ pie darba!';
  toast(msg);
  notify(msg);
  if (current === 'fokuss' || current === 'parskats') refresh();
}

/* ---------- Taimeris (1 s) ---------- */
let lastTitle = document.title;
setInterval(() => {
  if (!S) return;
  const p = S.pomo, left = pomoLeft();
  if (p.endAt && left <= 0) pomoFinish();
  const t = $('#timer'); if (t) t.textContent = fmtTime(pomoLeft());
  const running = !!S.pomo.endAt;
  ['#mini-timer', '#mini-timer-top'].forEach(sel => { const m = $(sel); if (m) { m.classList.toggle('on', running); if (running) m.innerHTML = `${ico('timer', 'style="width:15px;height:15px"')} ${fmtTime(pomoLeft())}`; } });
  document.title = running ? `${fmtTime(pomoLeft())} · ${S.pomo.mode === 'focus' ? 'Fokuss' : 'Pauze'} — WriteVibe` : lastTitle;
  const cd = $('#countdown'); if (cd && deadlineInfo().valid) cd.innerHTML = countdownHTML();
}, 1000);
