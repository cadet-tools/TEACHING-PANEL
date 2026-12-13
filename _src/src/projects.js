/* =========================================================
   VAIRĀKI DARBI: katram darbam savi avoti, uzdevumi, vadlīnijas,
   darba fails, termiņš un statistika. Kopīgi visiem darbiem:
   konts, izskats, rīki, datu bāzes, AI, sasniegumi.
   ========================================================= */
const PKEY = 'terminalis_projects', GKEY = 'terminalis_global', BASE_KEY = 'terminalis_v5';
const GLOBAL_KEYS = ['account', 'localMode', 'ui', 'toolsCustom', 'toolsHidden', 'cleanOpts', 'radios', 'databases', 'pomo', 'hintsSeen'];  // sasniegumi un statistika — katram darbam savi
const GLOBAL_SETTINGS = ['theme', 'editorFont', 'editorSize', 'cheakerUrl', 'showQuotes', 'sound', 'customQuotes', 'colors', 'radius', 'colorCSS', 'ai'];
const PROJ_COLORS = ['#0f766e', '#2563eb', '#7c3aed', '#c2410c', '#be185d', '#15803d', '#a16207', '#0e7490'];
let PROJ = null, noPersist = false;

const projKey = id => id === 'p0' ? BASE_KEY : BASE_KEY + ':' + id;
const workDocId = (id = PROJ?.current || 'p0') => id === 'p0' ? '__work' : '__work@' + id;
const workFileId = (id = PROJ?.current || 'p0') => id === 'p0' ? '__workfile' : '__workfile@' + id;
const fsKeyId = (id = PROJ?.current || 'p0') => id === 'p0' ? 'fsHandle' : 'fsHandle@' + id;
const driveName = (base, id = PROJ?.current || 'p0') => id === 'p0' ? base : base.replace(/(\.\w+)$/, `-${id}$1`);
const projById = id => PROJ.list.find(p => p.id === id);
const curProj = () => projById(PROJ.current) || PROJ.list[0];
const readJSON = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };

function projInit() {
  PROJ = readJSON(PKEY);
  if (!PROJ || !Array.isArray(PROJ.list) || !PROJ.list.length) {
    const old = readJSON(BASE_KEY);
    PROJ = { current: 'p0', list: [{ id: 'p0', title: old?.profile?.title || old?.profile?.workType || 'Mans darbs', color: PROJ_COLORS[0], created: 0, at: old ? Date.now() : 0 }], tomb: {}, updatedAt: 0 };
    localStorage.setItem(PKEY, JSON.stringify(PROJ));
  }
  PROJ.tomb = PROJ.tomb || {};
  if (!projById(PROJ.current)) PROJ.current = PROJ.list[0].id;
  KEY = projKey(PROJ.current);
}
function projSave(touch = true) { if (touch) PROJ.updatedAt = Date.now(); try { localStorage.setItem(PKEY, JSON.stringify(PROJ)); } catch (e) { } }

/* Kopīgie iestatījumi — vienādi visos darbos */
function pickGlobal(st) {
  const g = {}; for (const k of GLOBAL_KEYS) if (st[k] !== undefined) g[k] = st[k];
  g.settings = {}; for (const k of GLOBAL_SETTINGS) if (st.settings?.[k] !== undefined) g.settings[k] = st.settings[k];
  return g;
}
function applyGlobal(st) {
  const g = readJSON(GKEY); if (!g) return st;
  for (const k of GLOBAL_KEYS) if (g[k] !== undefined) st[k] = g[k];
  st.settings = { ...st.settings, ...(g.settings || {}) };
  return st;
}
function persistGlobal() { if (noPersist) return; try { localStorage.setItem(GKEY, JSON.stringify(pickGlobal(S))); } catch (e) { } }

/* Īss kopsavilkums par darbu (sarakstam) */
function projSummary(id) {
  const st = id === PROJ.current ? S : readJSON(projKey(id));
  if (!st) return null;
  const v = (st.work?.versions || [])[0];
  return { words: v ? (v.mainWords || v.words || 0) : 0, goal: st.settings?.wordGoal || 0, deadline: st.settings?.deadline, sources: (st.sources || []).length, tasks: (st.tasks || []).filter(t => !t.done).length, title: st.profile?.title || '', type: WORK_TYPES[st.settings?.workTypeId || 'bakalaura']?.name || '', file: v?.name || '' };
}

/* ---------- Pārslēgšana / izveide / dzēšana ---------- */
async function flushCurrent() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); } catch (e) { }
  if (S.account && typeof tokenValid === 'function' && tokenValid()) { try { await Promise.race([syncNow(), new Promise(r => setTimeout(r, 5000))]); } catch (e) { } }
}
async function switchProject(id) {
  if (!projById(id) || id === PROJ.current) return;
  await flushCurrent();
  PROJ.current = id; projSave(false);
  sessionStorage.setItem('terminalis_switched', id);
  track('project_switch');
  location.hash = 'parskats'; location.reload();
}
async function createProject({ title, typeId, copySchool }) {
  const id = 'p' + uid().slice(0, 8);
  const st = defaultState();
  Object.assign(st, pickGlobal(S)); st.settings = { ...st.settings, ...pickGlobal(S).settings };
  const wt = WORK_TYPES[typeId] || WORK_TYPES.bakalaura;
  st.settings.workTypeId = typeId; st.settings.wordGoal = wt.words; st.settings.minSources = wt.sources;
  st.profile.workType = wt.name; st.profile.title = '';
  if (copySchool) { st.school = clone(S.school); st.settings.profile = S.settings.profile; st.settings.style = S.settings.style; st.profile.university = S.profile.university; st.profile.name = S.profile.name; }
  st.meta = { updatedAt: Date.now(), lastRemote: 0, tomb: {} };
  localStorage.setItem(projKey(id), JSON.stringify(st));
  PROJ.list.push({ id, title: title || wt.name, color: PROJ_COLORS[PROJ.list.length % PROJ_COLORS.length], created: Date.now(), at: Date.now() });
  projSave(); track('project_add', { type: typeId });
  await switchProject(id);
}
async function purgeProjectLocal(id) {
  const st = readJSON(projKey(id));
  try {
    await idb.del('docs', workDocId(id)); await idb.del('files', workFileId(id)); await idb.del('files', fsKeyId(id));
    for (const g of st?.guidelines || []) { await idb.del('docs', g.id); await idb.del('files', g.id); }
  } catch (e) { }
  localStorage.removeItem(projKey(id));
  return st;
}
async function purgeProjectCloud(id, st) {
  if (typeof tokenValid !== 'function' || !tokenValid()) return false;
  const names = new Set([driveName('terminalis-state.json', id), driveName('terminalis-work.json', id), driveName('terminalis-work.bin', id)]);
  for (const g of st?.guidelines || []) { names.add(`terminalis-guide-${g.id}.json`); names.add(`terminalis-guide-${g.id}.bin`); }
  try { for (const f of await dList()) if (names.has(f.name)) await dDelete(f.id); return true; } catch (e) { return false; }
}
async function deleteProject(id) {
  const p = projById(id); if (!p) return;
  if (PROJ.list.length < 2) return toast('Vienam darbam jāpaliek — vari to notīrīt Iestatījumos', 'err');
  const st = await purgeProjectLocal(id);
  PROJ.list = PROJ.list.filter(x => x.id !== id); PROJ.tomb[id] = Date.now(); projSave();
  if (S.account) { await purgeProjectCloud(id, st); syncProjects().catch(() => { }); }
  track('project_del');
  if (id === PROJ.current) { noPersist = true; PROJ.current = PROJ.list[0].id; projSave(false); sessionStorage.setItem('terminalis_switched', PROJ.current); location.hash = 'darbi'; location.reload(); return; }
  toast(`Darbs “${p.title}” izdzēsts`); refresh();
}
function wipeAllProjectsLocal() {
  for (const p of PROJ.list) localStorage.removeItem(projKey(p.id));
  localStorage.removeItem(PKEY); localStorage.removeItem(GKEY); localStorage.removeItem(BASE_KEY);
}

/* ---------- Darbu saraksta sinhronizācija (Google Drive) ---------- */
const PROJ_FILE = 'terminalis-projects.json';
function mergeProjects(L, R) {
  const tomb = { ...(L.tomb || {}) }; for (const [k, v] of Object.entries(R.tomb || {})) tomb[k] = Math.max(tomb[k] || 0, v);
  const map = new Map();
  for (const p of [...(R.list || []), ...(L.list || [])]) { const o = map.get(p.id); if (!o || (p.at || 0) >= (o.at || 0)) map.set(p.id, p); }
  const list = [...map.values()].filter(p => !tomb[p.id]).sort((a, b) => (a.id === 'p0' ? -1 : b.id === 'p0' ? 1 : (a.created || 0) - (b.created || 0)));
  return { current: L.current, list, tomb, updatedAt: Math.max(L.updatedAt || 0, R.updatedAt || 0) };
}
async function syncProjects() {
  const f = await dFind(PROJ_FILE); let remote = null;
  if (f) { try { remote = await dRead(f.id); } catch (e) { } }
  const before = JSON.stringify(PROJ.list.map(p => p.id + p.title + p.color));
  if (remote?.list) {
    const merged = mergeProjects(PROJ, remote);
    const gone = PROJ.list.filter(p => merged.tomb[p.id]).map(p => p.id);
    for (const id of gone) await purgeProjectLocal(id);
    PROJ = merged;
    if (!projById(PROJ.current)) { noPersist = true; PROJ.current = PROJ.list[0]?.id || 'p0'; projSave(false); sessionStorage.setItem('terminalis_switched', PROJ.current); location.reload(); return; }
    for (const id of Object.keys(merged.tomb)) if (!(remote.tomb || {})[id]) await purgeProjectCloud(id, null);
  }
  const changed = !remote || JSON.stringify({ l: PROJ.list, t: PROJ.tomb }) !== JSON.stringify({ l: remote.list, t: remote.tomb || {} });
  if (changed) await dWrite(PROJ_FILE, JSON.stringify({ app: 'terminalis', list: PROJ.list, tomb: PROJ.tomb, updatedAt: PROJ.updatedAt || Date.now() }), 'application/json', f?.id);
  projSave(false);
  if (before !== JSON.stringify(PROJ.list.map(p => p.id + p.title + p.color))) { renderProjSwitch(); if (current === 'darbi') refresh(); }
}

/* ---------- Sānjoslas pārslēdzējs ---------- */
function renderProjSwitch() {
  const el = $('#proj-switch'); if (!el || !PROJ) return;
  const p = curProj(), n = PROJ.list.length;
  el.innerHTML = `<i class="pj-dot" style="background:${p.color}"></i><span class="pj-nm"><small>${n > 1 ? `Darbs 1 no ${n}`.replace('1', PROJ.list.indexOf(p) + 1) : 'Aktīvais darbs'}</small><b>${esc(p.title)}</b></span>${ico('swap')}`;
  el.title = 'Mani darbi — pārslēgt, pievienot vai noņemt';
}

/* ---------- Lapa “Mani darbi” ---------- */
PAGES.darbi = {
  render() {
    const cards = PROJ.list.map(p => {
      const s = projSummary(p.id), cur = p.id === PROJ.current;
      const dl = s?.deadline ? Math.ceil((new Date(s.deadline) - Date.now()) / 864e5) : null;
      const pct = s && s.goal ? Math.min(100, Math.round(s.words / s.goal * 100)) : 0;
      return `<div class="card pj-card ${cur ? 'cur' : ''}" style="--pj:${p.color}">
        <div class="pj-top"><i class="pj-dot" style="background:${p.color}"></i>
          <div style="min-width:0;flex:1"><h3>${esc(p.title)}</h3><p class="muted small">${s ? esc([s.type, s.title].filter(Boolean).join(' · ')) : 'Dati vēl nav ielādēti šajā ierīcē — atver, lai tos saņemtu no Google Drive'}</p></div>
          ${cur ? `<span class="chip ok">Atvērts</span>` : ''}</div>
        ${s ? `<div class="pj-stats"><span><b>${nf(s.words)}</b> / ${nf(s.goal)} vārdi</span><span><b>${s.sources}</b> avoti</span><span><b>${s.tasks}</b> uzdevumi</span>${dl !== null ? `<span class="${dl < 0 ? 'bad' : dl < 14 ? 'warnc' : ''}"><b>${dl < 0 ? 'nokavēts' : dl}</b>${dl < 0 ? '' : ' dienas līdz termiņam'}</span>` : ''}</div>
          <div class="progress"><i style="width:${pct}%;background:${p.color}"></i></div>${s.file ? `<p class="muted small" style="margin-top:6px">${ico('file')} ${esc(s.file)}</p>` : ''}` : ''}
        <div class="row" style="margin-top:12px">
          ${cur ? `<button class="btn sm" data-go="parskats">${ico('home')} Uz pārskatu</button>` : `<button class="btn sm primary" data-act="projOpen" data-id="${p.id}">Atvērt</button>`}
          <button class="btn sm" data-act="projRename" data-id="${p.id}">${ico('pen')} Pārdēvēt</button>
          <span class="pj-colors">${PROJ_COLORS.map(c => `<button class="pj-c ${c === p.color ? 'on' : ''}" style="background:${c}" data-act="projColor" data-id="${p.id}" data-c="${c}" aria-label="Krāsa"></button>`).join('')}</span>
          ${PROJ.list.length > 1 ? `<button class="btn sm danger" data-act="projDelete" data-id="${p.id}" style="margin-left:auto">${ico('trash')} Noņemt</button>` : ''}
        </div></div>`;
    }).join('');
    return `<div class="page-head"><div><h1>Mani darbi</h1><p class="sub">Raksti vairākus darbus vienlaikus — katram ir savi avoti, uzdevumi, vadlīnijas, darba fails un termiņš.</p></div>
      <div class="head-actions"><button class="btn primary" data-act="projNew">${ico('plus')} Pievienot darbu</button></div></div>
      ${hint('darbi', 'Kā strādāt ar vairākiem darbiem', `<ul>
        <li>Katrs darbs ir <b>atsevišķa darba vieta</b>: avotu bibliotēka, uzdevumi, prasības, vadlīnijas, termini, ieliktais darba fails un dienas statistika.</li>
        <li><b>Kopīgi visiem darbiem</b> ir konts, krāsas un tēma, rīku saraksts, datu bāzes un AI iestatījumi.</li>
        <li>Pārslēgt darbu var sānjoslā (augšā zem konta) vai šeit. Ja esi pieslēdzies ar Google, darbu saraksts sinhronizējas visās ierīcēs.</li>
        <li><b>Noņemot</b> darbu, tiek dzēsti tā dati šajā ierīcē un tavā Google Drive. Ja šaubies — vispirms Iestatījumos lejupielādē kopiju.</li></ul>`)}
      <div class="pj-grid">${cards}
        <button class="card pj-add" data-act="projNew">${ico('plus')}<b>Pievienot darbu</b><span class="muted small">kursa, bakalaura, maģistra vai cits darbs</span></button>
      </div>`;
  },
};

Object.assign(ACT_EXTRA, {
  projSwitch() { ACT.closeNav(); go('darbi'); },
  projOpen(el) { switchProject(el.dataset.id); },
  projNew() {
    openModal({ narrow: true, title: 'Jauns darbs', body: `<div class="stack">
      <label class="f">Nosaukums (tev pašam)<input id="pj-title" placeholder="Piem., Kursa darbs — psiholoģija" maxlength="80"></label>
      <label class="f">Darba veids<select id="pj-type">${Object.entries(WORK_TYPES).map(([k, w]) => `<option value="${k}" ${k === (S.settings.workTypeId || 'bakalaura') ? 'selected' : ''}>${w.name}</option>`).join('')}</select></label>
      <label class="row nowrap small"><input type="checkbox" id="pj-copy" checked> Pārņemt augstskolu, nozari, citēšanas stilu un vārdu no pašreizējā darba</label>
      <p class="help">Avoti, uzdevumi un vadlīnijas jaunajā darbā sāksies tukši. Vārdu mērķi un minimālo avotu skaitu iestata pēc darba veida — vēlāk to var mainīt.</p></div>`,
      foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="projCreate">${ico('plus')} Izveidot un atvērt</button>` });
    setTimeout(() => $('#pj-title')?.focus(), 50);
  },
  projCreate() { const title = $('#pj-title').value.trim(), typeId = $('#pj-type').value, copySchool = $('#pj-copy').checked; closeModal(); createProject({ title, typeId, copySchool }); },
  async projRename(el) {
    const p = projById(el.dataset.id); const t = await askText('Darba nosaukums:', p.title); if (t === null || !t.trim()) return;
    p.title = t.trim().slice(0, 80); p.at = Date.now(); projSave(); renderProjSwitch(); refresh(); if (S.account && tokenValid()) syncProjects().catch(() => { });
  },
  projColor(el) { const p = projById(el.dataset.id); p.color = el.dataset.c; p.at = Date.now(); projSave(); renderProjSwitch(); refresh(); if (S.account && tokenValid()) syncProjects().catch(() => { }); },
  projDelete(el) {
    const p = projById(el.dataset.id);
    openModal({ narrow: true, title: 'Noņemt darbu', body: `<p>Tiks neatgriezeniski dzēsts darbs <b>“${esc(p.title)}”</b>: tā avoti, uzdevumi, vadlīnijas, ieliktais darba fails un statistika${S.account ? ' — šajā ierīcē un tavā Google Drive' : ' šajā ierīcē'}.</p><p class="muted small" style="margin-top:8px">Pārējie darbi netiek skarti. Lai apstiprinātu, ieraksti <b>DZĒST</b>.</p><input id="pj-confirm" style="margin-top:10px" autocomplete="off">`,
      foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn danger" data-act="projDeleteGo" data-id="${p.id}">${ico('trash')} Noņemt darbu</button>` });
    setTimeout(() => $('#pj-confirm')?.focus(), 50);
  },
  projDeleteGo(el) { if (($('#pj-confirm').value || '').trim().toUpperCase() !== 'DZĒST') return toast('Ieraksti DZĒST, lai apstiprinātu', 'err'); closeModal(); deleteProject(el.dataset.id); },
});
