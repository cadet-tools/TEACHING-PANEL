/* =========================================================
   DARBĪBAS (visas pogas ar data-act)
   ========================================================= */
const byId = (arr, id) => arr.find(x => x.id === id);
const ACT = {
  toggleTheme() { const cur = document.documentElement.dataset.theme; S.settings.theme = cur === 'dark' ? 'light' : 'dark'; applyTheme(); save(); if (current === 'iestatijumi') refresh(); },
  openNav() { document.body.classList.add('nav-open'); },
  closeNav() { document.body.classList.remove('nav-open'); },
  closeModal() { closeModal(); if (viewer?.url) { URL.revokeObjectURL(viewer.url); viewer = null; } },
  refresh() { refresh(); toast('Atjaunots'); },
  exportAll, nextQuote() { quoteIdx++; const q = $('#quote'); if (q) { q.style.opacity = 0; setTimeout(() => { const a = allQuotes(); q.textContent = `“${a[quoteIdx % a.length]}”`; q.style.opacity = 1; }, 300); } },

  /* Mans darbs */
  pickWork() { $('#file-work').click(); },
  toCheaker() { sendToCheaker(); },
  closeCheaker() { closeCheakerFrame(); cheakerJob = null; },
  addPhrase() { const v = $('#new-phrase').value; if (!v.trim()) return; S.phrases.push(v.endsWith(' ') ? v : v + ' '); save(); refresh(); },
  delPhrase(el) { S.phrases.splice(+el.dataset.i, 1); save(); refresh(); },
  fbAdd() { const t = $('#fb-text').value.trim(); if (!t) return $('#fb-text').focus(); S.work.feedback.unshift({ id: uid(), text: t, at: Date.now(), done: false }); save(); refresh(); },
  fbToggle(el) { const f = byId(S.work.feedback, el.dataset.id); f.done = !f.done; save(); refresh(); },
  fbDel(el) { S.work.feedback = S.work.feedback.filter(f => f.id !== el.dataset.id); save(); refresh(); },
  fbTask(el) { const f = byId(S.work.feedback, el.dataset.id); S.tasks.push({ id: uid(), text: f.text, prio: 'high', due: '', chap: '', done: false, added: Date.now() }); save(); renderNav(); toast('Pievienots uzdevumiem ar augstu prioritāti'); },
  async verDel(el) { if (!(await askOK('Dzēst šo versijas ierakstu no vēstures?'))) return; S.work.versions = S.work.versions.filter(v => v.id !== el.dataset.id); trackWords(); save(); refresh(); },
  legacyDl() { download(S.chapters.filter(c => c.text.trim()).map(c => `${c.title}\n\n${c.text}`).join('\n\n\n'), 'vecais-melnraksts.txt'); },
  expRefs() { computeSuffixes(); download(sortedSources().map(s => formatRef(s).plain).join('\n\n'), `avoti-${dKey()}.txt`); },

  /* Uzdevumi */
  addTask() {
    const el = $('#t-text'); let text = el.value.trim(); if (!text) return el.focus();
    let prio = $('#t-prio').value; if (text.startsWith('!')) { prio = 'high'; text = text.replace(/^!+\s*/, ''); }
    S.tasks.push({ id: uid(), text, prio, due: $('#t-due').value, chap: $('#t-chap').value, done: false, added: Date.now() }); save(); refresh(); $('#t-text')?.focus();
  },
  toggleTask(el) { const t = byId(S.tasks, el.dataset.id); t.done = !t.done; if (t.done) { S.stats.tasksDone = (S.stats.tasksDone || 0) + 1; toast('✓ Labi padarīts!'); } save(); checkAch(); refresh(); },
  async editTask(el) { const t = byId(S.tasks, el.dataset.id); const v = await askText('Labot uzdevumu:', t.text); if (v === null) return; t.text = v.trim() || t.text; const d = await askText('Termiņš (GGGG-MM-DD, tukšs — bez termiņa):', t.due || ''); if (d !== null) t.due = /^\d{4}-\d{2}-\d{2}$/.test(d.trim()) ? d.trim() : ''; save(); refresh(); },
  delTask(el) { S.tasks = S.tasks.filter(t => t.id !== el.dataset.id); save(); refresh(); },
  async clearDone() { if (!(await askOK('Dzēst visus paveiktos uzdevumus?'))) return; S.tasks = S.tasks.filter(t => !t.done); save(); refresh(); },
  taskFilter(el) { S.taskFilter = el.dataset.k; save(); refresh(); },

  /* Fokuss */
  async pomoMode(el) { const p = S.pomo; if (p.endAt && !(await askOK('Taimeris darbojas. Pārslēgt?'))) return; p.mode = el.dataset.k; p.dur = p.mode === 'focus' ? 25 : 5; p.endAt = null; p.left = null; save(); refresh(); },
  pomoStart() { const p = S.pomo; p.endAt = Date.now() + (p.left ?? p.dur * 60) * 1000; p.left = null; save(); refresh(); },
  pomoPause() { const p = S.pomo; p.left = pomoLeft(); p.endAt = null; save(); refresh(); },
  pomoReset() { const p = S.pomo; p.endAt = null; p.left = null; save(); refresh(); },
  pomoSet(el) { const p = S.pomo; p.dur = +el.dataset.m; p.endAt = null; p.left = null; save(); refresh(); },
  pomoCustom() { const m = +$('#pomo-custom').value; if (!m || m < 1 || m > 240) return toast('Ievadi minūtes no 1 līdz 240', 'err'); ACT.pomoSet({ dataset: { m } }); },
  async notifPerm() {
    const st = notifStatus(); if (st.k !== 'ask' && st.k !== 'off') { refresh(); return toast(st.t, st.k === 'on' ? 'ok' : 'err'); }
    try { const r = await Notification.requestPermission(); toast(r === 'granted' ? 'Paziņojumi atļauti' : 'Paziņojumi netika atļauti', r === 'granted' ? 'ok' : 'err'); if (r === 'granted') notify('Paziņojumi strādā! Šādi tevi brīdinās, kad beigsies fokusa sesija.'); } catch (e) { toast('Neizdevās: ' + e.message, 'err'); }
    refresh();
  },
  soundTest() { beep(true); toast(S.settings.sound ? 'Skaņas pārbaude — vai dzirdēji trīs toņus?' : 'Skaņas pārbaude. Taimera beigās skaņa būs tikai tad, ja atzīmēsi “Skaņas signāls beigās”.', 'info'); },
  notifTest() { notify('Pārbaude: paziņojumi strādā ✓'); toast('Paziņojums nosūtīts — tam jāparādās ekrānā', 'info'); },
  openRadio(el) { const r = byId(S.radios, el.dataset.id); window.open(r.url, 'TerminalisRadio', 'width=860,height=520'); },
  delRadio(el) { S.radios = S.radios.filter(r => r.id !== el.dataset.id); save(); refresh(); },
  addRadio() { const n = $('#r-name').value.trim(), u = $('#r-url').value.trim(); if (!/^https?:\/\//.test(u)) return toast('Ievadi derīgu saiti (https://…)', 'err'); S.radios.push({ id: uid(), name: n || u, url: u }); save(); refresh(); },

  /* Avoti */
  srcNew() { srcForm(blankSource()); },
  srcEdit(el) { const s = byId(S.sources, el.dataset.id); if (s) srcForm(s); },
  srcSave() {
    if (!editing.title.trim() && !editing.authors.trim()) return toast('Ievadi vismaz nosaukumu vai autoru', 'err');
    editing.pages = editing.pages ? dash(editing.pages) : ''; editing.doi = cleanDoi(editing.doi);
    const i = S.sources.findIndex(x => x.id === editing.id);
    if (i >= 0) S.sources[i] = editing; else { S.sources.push(editing); track('source_add', { type: editing.type }); }
    save(); closeModal(); checkAch(); refresh(); toast(i >= 0 ? 'Avots atjaunināts' : 'Avots pievienots');
  },
  async srcDel(el) { const s = byId(S.sources, el.dataset.id); if (!(await askOK(`Dzēst avotu “${(s.title || '').slice(0, 60)}”?`))) return; S.sources = S.sources.filter(x => x.id !== s.id); save(); refresh(); },
  copyRef(el) { computeSuffixes(); const f = formatRef(byId(S.sources, el.dataset.id)); copyText(f.plain, `<span style="font-family:'Times New Roman';font-size:12pt">${f.html}</span>`); },
  copyCite(el) { computeSuffixes(); copyText(inText(byId(S.sources, el.dataset.id))); },
  copyAllRefs() {
    if (!S.sources.length) return toast('Nav avotu', 'err'); computeSuffixes();
    const l = sortedSources().map(formatRef);
    copyText(l.map(f => f.plain).join('\n'), l.map(f => `<p style="font-family:'Times New Roman';font-size:12pt;margin:0 0 6pt 1.27cm;text-indent:-1.27cm">${f.html}</p>`).join(''));
  },
  setStyle(el) { S.settings.style = el.dataset.k; save(); refresh(); },
  setRefLang(el) { S.settings.refLang = el.dataset.k; save(); refresh(); },
  doiImport() {
    openModal({ narrow: true, title: 'Ielādēt avotu pēc DOI, ISBN vai nosaukuma', body: `<label class="f">DOI, ISBN, raksta nosaukums vai viss avota ieraksts<input id="doi-in" placeholder="10.1080/02640414.2019.1234567 · 978-9934-0-1234-5 · raksta nosaukums"></label><div id="doi-res"></div>
      <p class="help" style="margin-top:8px">DOI dati nāk no <b>Crossref</b>, ISBN — no <b>Open Library</b>, nosaukumu meklē Crossref un OpenAlex. Pēc ielādes atvērsies forma, kur dati jāpārbauda pret oriģinālu (īpaši autoru vārdi, latviešu burti un lappuses).</p>`,
      foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="doiFetch" id="doi-btn">${ico('download')} Ielādēt</button>` });
    const i = $('#doi-in'); i.focus(); i.addEventListener('keydown', e => { if (e.key === 'Enter') ACT.doiFetch(); });
  },
  async doiFetch() {
    const v = $('#doi-in').value.trim(); if (!v) return; const b = $('#doi-btn'); b.disabled = true; b.textContent = 'Ielādē…';
    try {
      const doi = cleanDoi(v), isbn = v.replace(/[-\s]/g, '');
      if (!/^10\.\d{4,9}\//.test(doi) && !/^(\d{9}[\dXx]|\d{13})$/.test(isbn)) {
        if (v.length < 8) throw new Error('Ieraksti DOI, ISBN vai vismaz dažus nosaukuma vārdus');
        const list = await searchWorks(v);
        $('#doi-res').innerHTML = list.length ? `<div class="small muted" style="margin:10px 0 6px">Atrasti ${list.length} — izvēlies īsto:</div><div class="list">${list.map((x, i) => `<div class="item"><div class="body"><div class="title">${esc(x.title)}</div><div class="meta">${esc(x.authors.slice(0, 3).join(', '))}${x.authors.length > 3 ? ' u.c.' : ''} · ${esc(x.year || '?')}${x.venue ? ' · ' + esc(x.venue) : ''} · ${esc(x.src)}</div></div><div class="acts"><button class="btn sm primary" data-act="doiPick" data-i="${i}">Izvēlēties</button></div></div>`).join('')}</div>` : '<div class="empty" style="margin-top:10px">Nekas netika atrasts. Grāmatām un latviešu izdevumiem pievieno avotu ar roku.</div>';
        window.__doiList = list; b.disabled = false; b.innerHTML = ico('search') + ' Meklēt vēlreiz'; return;
      }
      const src = /^10\.\d{4,9}\//.test(doi) ? await fetchDoi(doi) : await fetchIsbn(isbn);
      if (S.sources.some(s => (src.doi && cleanDoi(s.doi).toLowerCase() === src.doi.toLowerCase()) || norm(s.title) === norm(src.title))) toast('Uzmanību: līdzīgs avots jau ir bibliotēkā', 'err');
      track('doi_import'); srcForm(src, 'Dati ielādēti automātiski. <b>Pārbaudi tos pret oriģinālo avotu</b> — datubāzēs mēdz būt kļūdas (latviešu burti, autoru secība, lappuses). Pēc pārbaudes atzīmē “Pārbaudīts oriģinālā”.');
    } catch (e) { toast(e.message.includes('fetch') ? 'Nav savienojuma ar datubāzi — pārbaudi internetu' : e.message, 'err'); b.disabled = false; b.innerHTML = ico('download') + ' Ielādēt'; }
  },
  async doiPick(el) {
    const x = (window.__doiList || [])[+el.dataset.i]; if (!x) return; el.disabled = true; el.textContent = 'Ielādē…';
    try {
      const src = x.doi ? await fetchDoi(x.doi) : blankSource({ type: x.type === 'book' ? 'book' : 'article', authors: x.authors.map(n => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p.pop()}, ${p.join(' ')}` : '=' + n; }).join('\n'), year: x.year, title: x.title, container: x.venue || '', lang: 'foreign' });
      if (S.sources.some(s => (src.doi && cleanDoi(s.doi).toLowerCase() === String(src.doi).toLowerCase()) || norm(s.title) === norm(src.title))) toast('Uzmanību: līdzīgs avots jau ir bibliotēkā', 'err');
      track('doi_search_pick'); srcForm(src, 'Dati ielādēti automātiski. <b>Pārbaudi tos pret oriģinālo avotu</b> — datubāzēs mēdz būt kļūdas (latviešu burti, autoru secība, lappuses). Pēc pārbaudes atzīmē “Pārbaudīts oriģinālā”.');
    } catch (e) { toast(e.message, 'err'); el.disabled = false; el.textContent = 'Izvēlēties'; }
  },
  chkLevel(el) { S.chkLevel = el.dataset.k; save(); refresh(); },
  rcFrom(el) { S.ui = S.ui || {}; S.ui.rcFrom = el.dataset.k; save(); refresh(); },

  /* Datu bāzes */
  dbNew() { dbForm(null); },
  dbEdit(el) { dbForm(byId(S.databases, el.dataset.id)); },
  dbSave(el) {
    const name = $('#db-name').value.trim(), url = $('#db-url').value.trim(), search = $('#db-search').value.trim();
    if (!name || !/^https?:\/\//.test(url)) return toast('Vajag nosaukumu un saiti, kas sākas ar https://', 'err');
    if (search && !search.includes('{q}')) return toast('Meklēšanas adresē jābūt {q}', 'err');
    const d = { name, url, search, cat: $('#db-cat').value.trim() || 'Cits', note: $('#db-note').value.trim() };
    const ex = byId(S.databases, el.dataset.id); if (ex) Object.assign(ex, d); else S.databases.push({ id: uid(), ...d });
    save(); closeModal(); refresh(); toast('Datu bāze saglabāta');
  },
  async dbDel(el) { const d = byId(S.databases, el.dataset.id); if (!(await askOK(`Noņemt “${d.name}” no saraksta?`))) return; S.databases = S.databases.filter(x => x.id !== d.id); save(); refresh(); },
  async dbReset() { if (!(await askOK('Pievienot noklusējuma datu bāzes, kuru sarakstā trūkst? Tavas pievienotās paliks.'))) return; const have = new Set(S.databases.map(d => norm(d.name))); defaultDatabases().forEach(d => { if (!have.has(norm(d.name))) S.databases.push(d); }); save(); refresh(); },
  dbSearch() {
    const q = $('#db-q').value.trim(), d = byId(S.databases, $('#db-sel').value); if (!q) return $('#db-q').focus(); if (!d) return toast('Nav datu bāzes ar meklēšanas adresi', 'err');
    window.open(d.search.replace('{q}', encodeURIComponent(q)), '_blank', 'noopener');
    S.searchLog.unshift({ t: Date.now(), db: d.name, q }); S.searchLog = S.searchLog.slice(0, 200); save(); refresh();
  },
  copyLog() { copyText(S.searchLog.map(l => `${new Date(l.t).toLocaleDateString('lv-LV')}\t${l.db}\t${l.q}`).join('\n')); },
  async clearLog() { if (await askOK('Notīrīt meklēšanas žurnālu?')) { S.searchLog = []; save(); refresh(); } },

  /* Vadlīnijas */
  pickGuide() { $('#file-guide').click(); },
  guideUse(el) { const g = byId(S.guidelines, el.dataset.id); g.use = el.checked; save(); refresh(); },
  async delGuide(el) { const g = byId(S.guidelines, el.dataset.id); if (!(await askOK(`Dzēst dokumentu “${g.name}”? Prasību saraksta punkti paliks.`))) return; if (g.cloud) cloudGuideDelete(g.id); await idb.del('docs', g.id); await idb.del('files', g.id); DOCS.delete(g.id); S.guidelines = S.guidelines.filter(x => x.id !== g.id); save(); refresh(); },
  gq(el) { guideQuery = el.dataset.q; $('#g-q').value = guideQuery; guideSearch(); },
  openDoc(el) { openDoc(el.dataset.id, +el.dataset.page || 1, el.dataset.q || ''); },
  vTab(el) { viewer.tab = el.dataset.k; drawViewer(); },
  vPage(el) { viewer.page = Math.min(DOCS.get(viewer.id).pages.length, Math.max(1, viewer.page + +el.dataset.d)); drawViewer(); },
  toChecklist(el) {
    const d = DOCS.get(el.dataset.doc), cat = CATS.find(([, , re]) => { re.lastIndex = 0; return new RegExp(re.source, 'iu').test(el.dataset.text); });
    S.checklist.push({ id: uid(), text: el.dataset.text, cat: cat ? cat[1].split(':')[0].split(' (')[0] : 'No vadlīnijām', done: false, docId: d.id, docName: d.name, kind: d.kind, page: +el.dataset.page });
    save(); el.disabled = true; el.innerHTML = '✓ Sarakstā'; el.classList.remove('primary'); renderNav(); toast('Pievienots Prasību sarakstam');
  },
  copyPlain(el) { copyText(el.dataset.text); },

  /* Prasības */
  chkAdd() { const t = $('#c-text').value.trim(); if (!t) return; S.checklist.push({ id: uid(), text: t, cat: $('#c-cat').value.trim() || 'Manas prasības', done: false }); save(); refresh(); $('#c-text')?.focus(); },
  chkToggle(el) { const c = byId(S.checklist, el.dataset.id); c.done = !c.done; save(); checkAch(); refresh(); },
  async chkEdit(el) { const c = byId(S.checklist, el.dataset.id); const v = await askText('Prasības teksts:', c.text); if (v === null) return; c.text = v.trim() || c.text; const n = await askText('Piezīme (nav obligāti):', c.note || ''); if (n !== null) c.note = n.trim(); save(); refresh(); },
  chkDel(el) { S.checklist = S.checklist.filter(c => c.id !== el.dataset.id); save(); refresh(); },
  chkFilter(el) { S.chkFilter = el.dataset.k; save(); refresh(); },
  chkGeneric() { const have = new Set(S.checklist.map(c => c.text)); const add = defaultChecklist().filter(c => !have.has(c.text)); S.checklist.push(...add); save(); refresh(); toast(add.length ? `Pievienoti ${add.length} punkti` : 'Visi vispārīgie punkti jau ir sarakstā'); },
  async chkClear() { if (await askOK('Dzēst visu prasību sarakstu?')) { S.checklist = []; save(); refresh(); } },
  chkExport() { download(S.checklist.map(c => `[${c.done ? 'x' : ' '}] ${c.text}${c.docName ? ` — ${c.docName}, ${unitLabel(c.kind, c.page)}` : ''}${c.note ? ` (${c.note})` : ''}`).join('\n'), `prasibas-${dKey()}.txt`); },

  /* Iestatījumi */
  setSeg(el) { setPath(el.dataset.path, el.dataset.k); save(); if (el.dataset.path === 'settings.theme') applyTheme(); refresh(); },
  importPick() { $('#file-import').click(); },
  async fsConnect() {
    try {
      fsHandle = await showSaveFilePicker({ suggestedName: 'terminalis-dati.json', types: [{ description: 'WriteVibe dati', accept: { 'application/json': ['.json'] } }] });
      await idb.put('files', { id: fsKeyId(), handle: fsHandle }); S.fsName = fsHandle.name; save(); await writeFs(); toast('Fails piesaistīts — izmaiņas tiks rakstītas arī datorā'); refresh();
    } catch (e) { if (e.name !== 'AbortError') toast('Neizdevās: ' + e.message, 'err'); }
  },
  async fsReconnect() { if (fsHandle && (await fsHandle.requestPermission({ mode: 'readwrite' })) === 'granted') { fsNeedsPerm = false; await writeFs(); toast('Savienojums ar failu atjaunots'); refresh(); } },
  async fsDisconnect() { fsHandle = null; fsNeedsPerm = false; S.fsName = ''; await idb.del('files', fsKeyId()); save(); refresh(); },
  async wipeAll() {
    if (!(await askOK('DZĒST VISUS DATUS? Teksts, avoti, uzdevumi, dokumenti un kopijas tiks neatgriezeniski izdzēsti no šī pārlūka.'))) return;
    if (await askText('Lai apstiprinātu, ieraksti: DZĒST') !== 'DZĒST') return toast('Atcelts');
    wipeAllProjectsLocal(); for (const s of ['docs', 'files', 'snapshots']) await idb.clear(s); location.reload();
  },
};
Object.assign(ACT, ACT_EXTRA);
const CHANGE = {
  setStatus(el) { S.work.status[el.dataset.k] = el.value; save(); refresh(); },
};
Object.assign(CHANGE, CHANGE_EXTRA);

/* ---------- Notikumu deleģēšana ---------- */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { e.preventDefault(); ACT.closeNav(); if (g.dataset.focus) goFocus(g.dataset.go, g.dataset.focus); else go(g.dataset.go); return; }
  const a = e.target.closest('[data-act]');
  if (a && ACT[a.dataset.act] && !a.disabled) { if (a.tagName === 'A') e.preventDefault(); ACT[a.dataset.act](a, e); }
});
document.addEventListener('change', e => {
  const c = e.target.closest('[data-change]'); if (c && CHANGE[c.dataset.change]) CHANGE[c.dataset.change](c);
});
const onBind = e => {
  const el = e.target.closest('[data-bind]'); if (!el) return;
  if (e.type === 'input' && (el.tagName === 'SELECT' || el.type === 'checkbox')) return;
  const v = el.type === 'checkbox' ? el.checked : el.dataset.type === 'number' ? (+el.value || 0) : el.value;
  setPath(el.dataset.bind, v); if (el.dataset.bind === 'settings.deadline') setDeadlineValue(v); save();
  if (el.dataset.rerender) refresh();
  if (el.dataset.bind === 'settings.editorSize') { const b = el.parentElement.querySelector('b'); if (b) b.textContent = v + 'px'; }
};
document.addEventListener('input', onBind);
document.addEventListener('change', onBind);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') ACT.closeModal(); });
$('#file-import').addEventListener('change', e => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
$('#file-guide').addEventListener('change', e => { addGuideFiles([...e.target.files]); e.target.value = ''; });
$('#file-work').addEventListener('change', e => { if (e.target.files[0]) addWorkFile(e.target.files[0]); e.target.value = ''; });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target?.matches?.('.brand[data-act]')) { ACT.appReload(); return; }
  if (e.key === 'Escape') { if ($('#modal').classList.contains('on')) ACT.closeModal(); else ACT.closeNav(); }
  if (e.altKey && /^[1-9]$/.test(e.key)) { const ids = NAV.flatMap(g => g.items.map(i => i[0])); if (ids[+e.key - 1]) { e.preventDefault(); go(ids[+e.key - 1]); } }
});
window.addEventListener('hashchange', render);
window.addEventListener('beforeunload', () => { if (noPersist) return; try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); } catch (e) { } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && !noPersist) { try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); } catch (e) { } } });

/* ---------- Palaišana ---------- */
async function init() {
  const started = Date.now();
  if (window.ACAD) { const st = document.createElement('style'); st.textContent = ACAD.css; document.head.appendChild(st); }
  load();
  $('#menu-btn').innerHTML = ico('menu'); $('#modal-x').innerHTML = ico('x'); $('#search-btn-top').innerHTML = ico('search'); $('#install-ico').innerHTML = ico('download'); $('.sb-ico').innerHTML = ico('search');
  applyTheme(); today(); trackWords();
  try { await idb.open(); await loadDocs(); await loadWork(); const h = await idb.get('files', fsKeyId()); if (h?.handle) { fsHandle = h.handle; fsNeedsPerm = (await fsHandle.queryPermission({ mode: 'readwrite' })) !== 'granted'; } }
  catch (e) { console.warn('IndexedDB nav pieejams', e); }
  // Sinhronizē dokumentu sarakstu ar IndexedDB
  S.guidelines = S.guidelines.filter(g => (DOCS.has(g.id) || g.cloud) && !String(g.id).startsWith('__work'));
  renderProjSwitch(); updateInstallBtn(); paintConn(); render();
  setTimeout(() => refreshAnalysis(false), 1500); updateSavePill(); checkAch(); initCloud(); wordInit();
  const sw0 = sessionStorage.getItem('terminalis_switched'); if (sw0) { sessionStorage.removeItem('terminalis_switched'); $('#splash')?.remove(); setTimeout(() => toast(sw0 === 'reload' ? 'WriteVibe pārlādēts ✓' : `Atvērts darbs: ${curProj().title}`), 300); if (S.account && GOOGLE_ON && !tokenValid()) setSync('auth'); }
    // adresē nepaliek ?q= (citādi “Pievienot sākuma ekrānam” saglabātu meklējumu)
  if (location.search) try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { }
  try { navigator.storage?.persist?.(); } catch (e) { }
  setInterval(() => { if (S.settings.showQuotes && current === 'parskats') ACT.nextQuote(); }, 20000);
  setInterval(() => { const k = dKey(); if (!S.daily[k]) { today(); if (current === 'parskats') refresh(); } }, 60000);
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
  // Ielādes ekrāns — 3 sekundes
  const sp = $('#splash'); if (sp) {
    const hide = () => { sp.classList.add('out'); setTimeout(() => sp.remove(), 600); };
    sp.addEventListener('click', hide);
    setTimeout(hide, Math.max(0, (WORD_MODE ? 700 : 3000) - (Date.now() - started)));
  }
}
init();
