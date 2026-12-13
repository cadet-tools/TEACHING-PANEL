/* =========================================================
   LAPA: Mans darbs — darba fails, versijas, pārbaude, CHEAKER
   ========================================================= */
let WORK = null; // pēdējā analīze: {name, units, acad, mainText}
const STATUSES = [['todo', 'Nav sākts', 0], ['draft', 'Melnraksts', 40], ['review', 'Pie vadītāja', 65], ['fix', 'Jālabo', 75], ['done', 'Gatavs', 100]];
const ST = Object.fromEntries(STATUSES.map(s => [s[0], s]));
const workTexts = () => WORK ? [{ title: 'Darbs', text: WORK.mainText || '' }] : [];
const mainSections = () => (WORK?.acad?.chapters || (WORK?.acad?.sections || []).filter(s => s.kind === 'main')).filter(s => s.words >= 25);
const workChapters = () => mainSections().map(s => s.title);
async function loadWork() { try { WORK = (await idb.get('docs', workDocId())) || null; } catch (e) { WORK = null; } }

async function addWorkFile(file) {
  toast('Analizē darbu…');
  try {
    const { units, headings, approx, kind } = await extractUnits(file);
    if (approx) toast('Vecais .doc formāts nolasīts aptuveni — precīzākai pārbaudei saglabā darbu kā .docx', 'err');
    const acad = ACAD.analyze(units, { glossary: S.terms });
    if (acad.words < 30) toast('Failā gandrīz nav teksta (skenēts PDF?). Analīze būs nepilnīga.', 'err');
    const mainText = acad.mainText; delete acad.mainText;
    WORK = { id: workDocId(), name: file.name, units, acad, mainText, headings, addedAt: Date.now(), acadVer: ANALYSIS_VER };
    await idb.put('docs', WORK);
    await idb.put('files', { id: workFileId(), name: file.name, blob: file });
    const prev = lastVersion();
    const v = { id: uid(), at: Date.now(), name: file.name, kind, size: file.size, words: acad.words, mainWords: acad.mainWords, pagesEst: acad.pagesEst, cites: acad.cites, refs: acad.refsCount, orphan: acad.orphan.length, uncited: acad.uncited.length, counts: acad.counts, headings, cheaker: null };
    S.work.versions.unshift(v); S.work.versions = S.work.versions.slice(0, 100);
    // pirmā versija ir esošais darbs, nevis šodien uzrakstītais — to dienas pieaugumā neskaita
    if (!prev) { const d = today(); d.start = v.mainWords || v.words || 0; }
    trackWords(); save(); checkAch(); track('work_upload', { format: kind, words: acad.mainWords });
    toast(prev ? `Jauna versija: ${nf(v.mainWords)} vārdi (${v.mainWords - (prev.mainWords || 0) >= 0 ? '+' : ''}${nf(v.mainWords - (prev.mainWords || 0))})` : `Darbs ielikts: ${nf(v.mainWords)} vārdi pamattekstā`);
    if (current === 'darbs' || current === 'parskats' || current === 'parbaude') refresh();
    if (S.account && GOOGLE_ON) setTimeout(() => cloudWorkUp(true), 600);
  } catch (e) { console.error(e); toast('Neizdevās nolasīt failu: ' + e.message, 'err'); }
}

/* --- CHEAKER savienojums --- */
let cheakerJob = null;
function cheakerFrame(url) {
  closeCheakerFrame();
  const o = document.createElement('div'); o.id = 'ck-frame';
  o.innerHTML = `<div class="ck-head"><b>${ico('shield')} CHEAKER</b><span class="muted small" id="ck-status">ielādē…</span><button class="btn sm" data-act="closeCheaker">${ico('x')} Aizvērt</button></div><iframe src="${esc(url)}" title="CHEAKER" allow="clipboard-write"></iframe>`;
  document.body.appendChild(o); document.body.style.overflow = 'hidden';
  return o.querySelector('iframe').contentWindow;
}
function closeCheakerFrame() { const o = $('#ck-frame'); if (o) { o.remove(); document.body.style.overflow = ''; } }
async function sendToCheaker() {
  const v = lastVersion(); if (!v) return toast('Vispirms ieliec darba failu', 'err');
  if (location.protocol === 'file:') return toast('Savienojums ar CHEAKER darbojas, kad WriteVibe atvērts no interneta adreses, nevis no faila datorā.', 'err');
  let target; try { target = new URL(S.settings.cheakerUrl || 'https://cadet-tools.github.io/cheaker/', location.href); } catch (e) { return toast('Nepareiza CHEAKER adrese iestatījumos', 'err'); }
  // Atsevišķa sesija: CHEAKER nerāda instruktora saglabātos darbus un nesaglabā šo
  target.searchParams.set('from', 'writevibe'); target.searchParams.set('s', uid().slice(0, 8));
  // Logs jāatver uzreiz pēc pieskāriena — citādi pārlūks (īpaši iPhone) to bloķē. Telefonā un instalētā lietotnē — iegultā logā.
  const embed = isStandalone() || matchMedia('(max-width:760px)').matches || WORD_MODE;
  if (WORD_MODE && wordReady) await wordRefresh(false);
  let win = null, framed = false;
  if (!embed) win = window.open(target.href, 'cheaker-' + target.searchParams.get('s'));
  if (!win) { win = cheakerFrame(target.href); framed = true; }
  const job = cheakerJob = { win, framed, origin: target.origin, blob: null, name: '', vid: v.id, sent: false, ready: false };
  toast('Atver CHEAKER…', 'info'); track('cheaker_send', { mode: framed ? 'frame' : 'tab' });
  let f = await idb.get('files', workFileId());
  if (!f?.blob && S.work.synced && S.account) { if (await cloudWorkDown()) f = await idb.get('files', workFileId()); }
  if (!f?.blob) {
    if (framed) closeCheakerFrame(); else try { win.close(); } catch (e) { }
    cheakerJob = null;
    return toast(S.account ? 'Darba fails ir tikai tajā ierīcē, kur to ieliki. Tur atver “Mans darbs” un nospied “☁ Saglabāt Google Drive” — tad tas būs pieejams arī šeit.' : 'Darba fails ir citā ierīcē — ieliec to šeit vēlreiz.', 'err');
  }
  job.blob = f.blob; job.name = f.name;
  if (job.ready) cheakerSend(job);
  setTimeout(() => { if (cheakerJob === job && !job.sent) toast('CHEAKER neatbildēja. Ja tas atvērās, ievelc failu tajā pats.', 'err'); }, 20000);
}
async function cheakerSend(j) {
  if (j.sent || !j.blob) return; j.sent = true;
  const buf = await j.blob.arrayBuffer();
  j.win.postMessage({ type: 'cheaker:file', id: j.vid, name: j.name, mime: j.blob.type, lastModified: Date.now(), buffer: buf }, j.origin, [buf]);
  const s = $('#ck-status'); if (s) s.textContent = 'pārbauda darbu…';
}
window.addEventListener('message', async ev => {
  const j = cheakerJob, d = ev.data; if (!j || !d || typeof d !== 'object' || ev.origin !== j.origin) return;
  if (d.type === 'cheaker:ready') { j.ready = true; cheakerSend(j); }
  if (d.type === 'cheaker:result') {
    const v = S.work.versions.find(x => x.id === d.id) || lastVersion(); if (!v) return;
    v.cheaker = { at: d.at, level: d.level, score: d.score, style: d.style, signals: (d.signals || []).slice(0, 12), okSignals: d.okSignals || 0, acad: d.acad || null };
    save(); toast('CHEAKER rezultāts saņemts'); const s = $('#ck-status'); if (s) s.textContent = 'rezultāts saglabāts WriteVibe ✓';
    if (current === 'darbs') refresh();
  }
});


/* --- Lapa --- */
const LEVEL = { AUGSTA: ['err', 'Augsts pazīmju līmenis'], 'VIDĒJA': ['warn', 'Vidējs pazīmju līmenis'], ZEMA: ['ok', 'Zems pazīmju līmenis'], NAV: ['', 'Nav vērtēts'] };
PAGES.darbs = {
  render() {
    const vs = S.work.versions, v = vs[0], prev = vs[1], a = WORK?.acad;
    const delta = v && prev ? v.mainWords - prev.mainWords : null;
    const legacy = S.chapters.filter(c => (c.text || '').trim());
    return `
    <div class="page-head"><div><h1>Mans darbs</h1><p>${v ? `Pēdējā versija: <b>${esc(v.name)}</b> · ${fmtDT(v.at)}` : 'Raksti Word kā parasti — šeit ieliec failu, lai redzētu progresu un pārbaudītu darbu'}</p></div>
      <div class="head-actions"><button class="btn ${v ? '' : 'primary'}" data-act="pickWork">${ico('upload')} ${v ? 'Ielikt jaunu versiju' : 'Ielikt darbu'}</button>${v ? `<button class="btn primary" data-act="toCheaker">${ico('shield')} Pārbaudīt CHEAKER</button>` : ''}${v ? `<button class="btn" data-act="reanalyzeWork" title="Pārbaudīt darbu vēlreiz ar jaunāko analīzi">${ico('refresh')} Pārbaudīt vēlreiz</button>` : ''}</div></div>
    ${hint('darbs', 'Kā strādā “Mans darbs”', `<ol>
      <li>Raksti darbu <b>Word</b>, LibreOffice vai Google Docs. Kad gribi redzēt progresu vai pārbaudīt — <b>ieliec failu</b>: .docx (ieteicams), .doc, .odt, .pdf, .rtf, .html vai .txt. No Google Docs: Fails → Lejupielādēt → Microsoft Word (.docx). Katra reize saglabājas kā <b>versija</b>.</li>
      <li>Panelis saskaita vārdus pamattekstā un pa nodaļām, pārbauda <b>struktūru</b>, <b>atsauces tekstā ↔ avotu sarakstu</b>, tabulu/attēlu numerāciju un noformējuma sīkumus. Nodaļas tiek atpazītas pēc Word <b>virsrakstu stiliem</b> (Virsraksts 1–3).</li>
      <li><b>Pārbaudīt CHEAKER</b> atver atsevišķu palīgrīku CHEAKER (metadati, AI pazīmes, stils, atsauces).</li>
      <li>${S.account ? 'Fails glabājas šajā ierīcē un automātiski arī <b>tavā Google Drive</b> (slēptā rīka mapē), lai to varētu atvērt telefonā vai citā datorā.' : 'Fails glabājas tikai tavā pārlūkā.'} Tas, ko rāda automātika, ir norāde, kur paskatīties — <b>pārbaudi pats</b>.</li></ol>`)}
    ${!v ? `<div class="drop" id="work-drop" data-act="pickWork" style="padding:48px 20px">${ico('upload', 'style="width:36px;height:36px"')}<div style="margin-top:10px;font-size:17px"><b>Ievelc savu darbu šeit</b> vai uzspied, lai izvēlētos</div><div class="small" style="margin-top:4px">Word (.docx, .doc) · LibreOffice (.odt) · PDF · RTF · HTML · TXT — fails paliek tikai tavā datorā</div></div><div class="grid" style="margin-top:16px">${writeShopHTML()}</div>` : `
    <div class="drop" id="work-drop" data-act="pickWork" style="padding:12px;margin-bottom:16px">${ico('upload')} <b>Ievelc jaunu versiju šeit</b> <span class="small">vai uzspied</span></div>
    <div class="grid cols-4" style="margin-bottom:16px">
      <section class="card stat"><div class="label">${ico('pen', 'style="width:15px;height:15px"')} Pamatteksts</div><div class="value">${nf(v.mainWords)} <small>vārdi</small></div>${delta != null ? `<span class="chip ${delta >= 0 ? 'ok' : 'warn'}" style="align-self:flex-start">${delta >= 0 ? '+' : ''}${nf(delta)} kopš iepriekšējās</span>` : '<span class="muted small">pirmā versija</span>'}</section>
      <section class="card stat"><div class="label">${ico('file', 'style="width:15px;height:15px"')} Apjoms</div><div class="value">≈ ${String(v.pagesEst).replace('.', ',')} <small>lpp.</small></div><span class="muted small">300 vārdi/lpp. · precīzi skaties Word</span></section>
      <section class="card stat"><div class="label">${ico('link', 'style="width:15px;height:15px"')} Atsauces / avoti</div><div class="value">${v.cites} <small>/ ${v.refs}</small></div>${v.orphan ? `<span class="chip err" style="align-self:flex-start">${v.orphan} bez avota</span>` : v.refs ? '<span class="chip ok" style="align-self:flex-start">sakrīt</span>' : '<span class="muted small">saraksts nav atrasts</span>'}</section>
      <section class="card stat"><div class="label">${ico('shield', 'style="width:15px;height:15px"')} CHEAKER</div>${v.cheaker ? `<div class="value" style="font-size:20px">${esc(v.cheaker.level)}</div><span class="chip ${LEVEL[v.cheaker.level]?.[0] || ''}" style="align-self:flex-start">${v.cheaker.style != null ? 'stila indekss ' + v.cheaker.style + '/100' : esc(LEVEL[v.cheaker.level]?.[1] || '')}</span>` : `<div class="value" style="font-size:18px;color:var(--muted)">nav pārbaudīts</div><button class="btn sm" data-act="toCheaker" style="align-self:flex-start">Pārbaudīt</button>`}</section>
    </div>
    ${cloudWorkRow()}
    ${!v.headings && /\.(docx|odt|doc)$/i.test(v.name) ? warnBox('Word failā netika atrasti <b>virsrakstu stili</b> (Virsraksts 1/2/3), tāpēc nodaļas noteiktas aptuveni. Word izmanto stilus “Virsraksts 1” nodaļām — tas vajadzīgs arī automātiskajam saturam.') : ''}
    <div class="grid dash">
      <section class="card span-8">
        <div class="card-head"><h2>${ico('shield')} Darba pārbaude</h2><span class="muted small">${esc(WORK?.name || '')}</span></div>
        ${a ? ACAD.html(a, { note: 'Avotu bibliotēkas salīdzinājums ar šo darbu — sadaļā <a href="#parbaude" data-go="parbaude" data-focus="darba avotu saraksts">Avotu pārbaude</a>.' }) : empty('Analīzes dati nav atrasti — ieliec failu vēlreiz.')}
      </section>
      <div class="span-4 stack" style="gap:16px">
        ${v.cheaker ? `<section class="card"><div class="card-head"><h2>${ico('shield')} CHEAKER</h2><span class="muted small">${fmtDT(v.cheaker.at)}</span></div>
          <div class="row" style="margin-bottom:8px"><span class="chip ${LEVEL[v.cheaker.level]?.[0] || ''}">${esc(LEVEL[v.cheaker.level]?.[1] || v.cheaker.level)}</span>${v.cheaker.okSignals ? `<span class="chip ok">${v.cheaker.okSignals} patstāvīga darba pazīmes</span>` : ''}</div>
          <div class="list">${v.cheaker.signals.length ? v.cheaker.signals.map(s => `<div class="issue"><span class="chip ${s.lvl === 'high' ? 'err' : s.lvl === 'med' ? 'warn' : 'info'}">${s.lvl === 'high' ? 'augsta' : s.lvl === 'med' ? 'vidēja' : s.lvl === 'low' ? 'zema' : 'info'}</span><span class="small">${esc(s.t)}</span></div>`).join('') : '<p class="small muted">Pazīmes netika atrastas.</p>'}</div>
          <p class="help" style="margin-top:8px">Pilnu analīzi un jautājumus redzi CHEAKER cilnē. Pazīmes — tās rāda vietas, ko vērts pārskatīt pašam.</p>
          <button class="btn sm" data-act="toCheaker" style="margin-top:6px">${ico('refresh')} Pārbaudīt vēlreiz</button></section>` : ''}
        <section class="card"><div class="card-head"><h2>${ico('list')} Nodaļu statuss</h2></div>
          ${workChapters().length ? `<div class="stack" style="gap:8px">${mainSections().map(s => { const k = norm(s.title), st = S.work.status[k] || 'todo'; return `<div class="row nowrap"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(s.title)}">${esc(s.title)}</div><div class="muted small">${nf(s.words)} vārdi</div></div><select data-change="setStatus" data-k="${esc(k)}" style="width:auto;padding:5px 8px;font-size:13px">${STATUSES.map(([id, l]) => `<option value="${id}" ${st === id ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`; }).join('')}</div>
          <hr class="sep"><div class="row small"><span>Gatavība</span><span class="spacer"></span><b>${readiness()}%</b></div><div class="progress" style="margin-top:6px"><i style="width:${readiness()}%"></i></div>` : '<p class="muted small">Nodaļas parādīsies pēc faila ielikšanas.</p>'}
        </section>
      </div>
      ${termsCardHTML()}
      ${profileCheckHTML()}
      ${aiCardHTML()}
      ${writeShopHTML()}
      <section class="card span-6">
        <div class="card-head"><h2>${ico('pen')} Vadītāja piezīmes</h2><span class="muted small">${S.work.feedback.filter(f => !f.done).length} neizpildītas</span></div>
        <div class="row nowrap"><textarea id="fb-text" rows="2" placeholder="Piem., 2. nodaļā pievienot definīcijas ar atsaucēm" style="flex:1"></textarea><button class="btn primary" data-act="fbAdd" style="align-self:stretch">${ico('plus')}</button></div>
        <div class="list" style="margin-top:10px">${S.work.feedback.length ? S.work.feedback.map(f => `<div class="item ${f.done ? 'done' : ''}"><input type="checkbox" ${f.done ? 'checked' : ''} data-act="fbToggle" data-id="${f.id}" style="margin-top:3px"><div class="body"><div class="title" style="font-weight:500">${esc(f.text)}</div><div class="meta">${fmtDate(f.at)}</div></div><div class="acts"><button class="btn sm ghost" data-act="fbTask" data-id="${f.id}" title="Pārvērst par uzdevumu">→ uzdevums</button><button class="btn sm ghost icon danger" data-act="fbDel" data-id="${f.id}" title="Dzēst">${ico('trash')}</button></div></div>`).join('') : '<p class="muted small">Pieraksti vadītāja labojumus — tā neviens nepaliks neizdarīts.</p>'}</div>
      </section>
      <section class="card span-6">
        <div class="card-head"><h2>${ico('refresh')} Versiju vēsture</h2><span class="muted small">${vs.length}</span></div>
        <div class="table-wrap"><table><thead><tr><th>Datums</th><th>Vārdi</th><th>±</th><th>Atsauces</th><th>CHEAKER</th><th></th></tr></thead><tbody>
        ${vs.slice(0, 15).map((x, i) => { const d = vs[i + 1] ? x.mainWords - vs[i + 1].mainWords : null; return `<tr><td title="${esc(x.name)}">${fmtDT(x.at)}</td><td>${nf(x.mainWords)}</td><td>${d == null ? '—' : `<span style="color:var(--${d >= 0 ? 'green' : 'red'})">${d >= 0 ? '+' : ''}${nf(d)}</span>`}</td><td>${x.cites}/${x.refs}${x.orphan ? ` <span class="chip err">${x.orphan}</span>` : ''}</td><td>${x.cheaker ? `<span class="chip ${LEVEL[x.cheaker.level]?.[0] || ''}">${esc(x.cheaker.level)}</span>` : '—'}</td><td><button class="btn sm ghost icon danger" data-act="verDel" data-id="${x.id}" title="Dzēst ierakstu">${ico('x')}</button></td></tr>`; }).join('')}</tbody></table></div>
      </section>
    </div>`}
    <div class="grid cols-2" style="margin-top:16px">
      <section class="card"><div class="card-head"><h2>${ico('copy')} Akadēmiskās frāzes</h2><span class="muted small">uzspied — nokopēsies</span></div>
        ${Object.entries(PHRASES).map(([g, arr]) => `<details style="margin-bottom:6px"><summary class="small" style="cursor:pointer;font-weight:600">${g}</summary><div class="row" style="margin:8px 0">${arr.map(p => `<button class="btn sm" data-act="copyPlain" data-text="${esc(p)}">${esc(p.trim())}…</button>`).join('')}</div></details>`).join('')}
        <details><summary class="small" style="cursor:pointer;font-weight:600">Manas frāzes (${S.phrases.length})</summary><div class="row" style="margin:8px 0">${S.phrases.map((p, i) => `<span class="row nowrap" style="gap:2px"><button class="btn sm" data-act="copyPlain" data-text="${esc(p)}">${esc(p)}</button><button class="btn sm ghost icon" data-act="delPhrase" data-i="${i}" title="Dzēst">${ico('x')}</button></span>`).join('')}</div>
          <div class="row nowrap"><input id="new-phrase" placeholder="Sava frāze, piem., Jāatzīmē, ka "><button class="btn sm" data-act="addPhrase">${ico('plus')}</button></div></details>
      </section>
      <section class="card"><div class="card-head"><h2>💡 Ideju piezīmes</h2><button class="btn sm ghost" data-act="openNotes">${ico('refresh')} Vēsture (${(S.scratchHist || []).length})</button></div>
        <textarea id="scratch" rows="8" placeholder="Domas, “jāpārbauda”, jautājumi vadītājam…" style="background:var(--amber-soft);border-color:color-mix(in srgb,var(--amber) 30%,transparent)">${esc(S.scratch)}</textarea>
        ${legacy.length ? `<p class="help" style="margin-top:10px">Iepriekšējā paneļa versijā rakstītais melnraksts saglabāts: <button class="btn sm" data-act="legacyDl">${ico('download')} Lejupielādēt (.txt)</button></p>` : ''}
      </section>
    </div>`;
  },
  mount() {
    const d = $('#work-drop');
    if (d) { ['dragenter', 'dragover'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add('over'); })); ['dragleave', 'drop'].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove('over'); })); d.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (f) addWorkFile(f); }); }
    const sc = $('#scratch'); if (sc) { noteBase = S.scratch || ''; noteBaseAt = Date.now(); sc.addEventListener('input', () => noteChanged(sc.value)); sc.addEventListener('blur', noteFlush); }
  },
};
function readiness() { const ch = workChapters(); if (!ch.length) return 0; return Math.round(ch.reduce((a, t) => a + ST[S.work.status[norm(t)] || 'todo'][2], 0) / ch.length); }

function cloudWorkRow() {
  if (!GOOGLE_ON || !S.account) return '';
  const sy = S.work.synced;
  if (sy && (!WORK || (WORK.syncedAt !== sy.at && (WORK.addedAt || 0) < sy.at)))
    return `<div class="cloud-row down">${ico('download')}<div><b>Citā ierīcē sinhronizēts darba fails</b><div class="small muted">${esc(sy.name)} · ${fmtDT(sy.at)}</div></div><button class="btn sm primary" data-act="cloudWorkDown">Lejupielādēt šajā ierīcē</button></div>`;
  if (WORK && sy && WORK.syncedAt === sy.at) return `<div class="cloud-row ok">${ico('check')}<div><b>Darba fails pieejams arī citās tavās ierīcēs</b><div class="small muted">${esc(sy.name)} · ${fmtDT(sy.at)}</div></div></div>`;
  if (WORK) return `<div class="cloud-row">${ico('upload')}<div><b>Vēlies redzēt šo darbu arī telefonā vai citā datorā?</b><div class="small muted">Fails tiks saglabāts tavā Google Drive slēptā mapē. Progress un vēsture sinhronizējas arī bez tā.</div></div><button class="btn sm primary" data-act="cloudWorkUp">☁ Saglabāt Google Drive</button></div>`;
  return '';
}

function termsCardHTML() {
  const L = WORK?.acad?.lang, gl = L?.gloss || [];
  return `<section class="card span-6"><div class="card-head"><h2>${ico('book')} Mani termini</h2><a class="btn sm ghost" href="https://termini.gov.lv/" target="_blank" rel="noopener">termini.gov.lv ${ico('ext', 'style="width:14px;height:14px"')}</a></div>
    <p class="help" style="margin-bottom:8px">Ieraksti darba galvenos terminus un variantus, kurus <b>nevajadzētu</b> lietot paralēli (piem., <i>kustību prasme</i> → nevēlami: <i>kustību iemaņa</i>). Pārbaude parādīs, kur lietoti varianti un vai termins definēts.</p>
    <div class="row nowrap"><input id="term-t" placeholder="Termins, piem., kustību prasme" style="flex:2"><input id="term-v" placeholder="Nevēlamie varianti, ar komatu" style="flex:2"><button class="btn primary" data-act="termAdd">${ico('plus')}</button></div>
    <div class="list" style="margin-top:10px">${(S.terms || []).map(t => { const g = gl.find(x => x.term === t.term); return `<div class="item"><div class="body"><div class="title">${esc(t.term)}${g ? ` <span class="chip">${g.n}×</span>` : ''}${g && g.defined === false ? ' <span class="chip warn">nav definīcijas pie 1. lietojuma</span>' : ''}${g && g.n === 0 ? ' <span class="chip warn">nav atrasts</span>' : ''}</div>${t.variants?.length ? `<div class="meta">Nevēlami: ${t.variants.map(v => { const k = g?.variants.find(x => x[0] === v); return `<span class="chip ${k ? 'err' : ''}">${esc(v)}${k ? ' ' + k[1] + '×' : ''}</span>`; }).join('')}</div>` : ''}</div><div class="acts"><button class="btn sm ghost icon danger" data-act="termDel" data-id="${t.id}" title="Dzēst">${ico('trash')}</button></div></div>`; }).join('') || '<p class="muted small">Vēl nav terminu.</p>'}</div>
    ${WORK && !WORK.acad?.lang ? '<p class="help">Ieliec darbu vēlreiz, lai redzētu terminoloģijas analīzi.</p>' : ''}
  </section>`;
}
function profileCheckHTML() {
  const p = profileOf(), chk = profileCheck();
  return `<section class="card span-6"><div class="card-head"><h2>${ico('target')} Atbilstība nozares struktūrai</h2>${p ? `<span class="chip acc">${esc(p.name.split(' (')[0].split(',')[0])}</span>` : ''}</div>
    ${!p ? `<p class="small muted">Izvēlies savu zinātņu nozari, lai salīdzinātu darba uzbūvi ar tipisku struktūru.</p><div class="row" style="margin-top:8px"><button class="btn sm primary" data-go="iestatijumi" data-focus="Darba profils">Izvēlēties nozari</button><button class="btn sm" data-go="struktura">Struktūras paraugi</button></div>`
      : chk ? `<div class="ac-pills">${chk.map(c => `<span class="ac-pill ${c.ok ? 'ok' : 'miss'}">${c.ok ? '✓' : '?'} ${esc(c.want)}</span>`).join('')}</div><p class="help" style="margin-top:8px">Salīdzina nodaļu nosaukumus ar tipisku ${esc(p.name.toLowerCase())} darba uzbūvi. Ja tava augstskola prasa citu struktūru — sek vadlīnijām.</p><button class="btn sm" data-go="struktura" style="margin-top:6px">Skatīt paraugu</button>` : '<p class="muted small">Ieliec darbu.</p>'}
  </section>`;
}
// Kad analīze uzlabota (jauna versija), esošo darbu pārbauda no jauna — rezultāti atbilst jaunākajai loģikai
const ANALYSIS_VER = (window.ACAD?.VERSION || '') + '/6.7.3';
async function refreshAnalysis(manual) {
  if (!WORK) { if (manual) toast('Vispirms ieliec darba failu', 'err'); return false; }
  if (!manual && WORK.acadVer === ANALYSIS_VER) return false;
  try {
    const f = await idb.get('files', workFileId());
    let units = WORK.units, headings = WORK.headings;
    if (f?.blob) { const file = f.blob instanceof File ? f.blob : new File([f.blob], f.name || WORK.name, { type: f.blob.type }); const x = await extractUnits(file); units = x.units; headings = x.headings; }
    if (!units) return false;
    const a = ACAD.analyze(units, { glossary: S.terms }); const mainText = a.mainText; delete a.mainText;
    Object.assign(WORK, { units, headings, acad: a, mainText, acadVer: ANALYSIS_VER }); await idb.put('docs', WORK);
    const v = S.work.versions.find(x => x.name === WORK.name && (!WORK.syncedAt || true)) || lastVersion();
    if (v === lastVersion()) Object.assign(v, { cites: a.cites, refs: a.refsCount, orphan: a.orphan.length, uncited: a.uncited.length, counts: a.counts, pagesEst: a.pagesEst, headings });
    save();
    if (manual) toast(`Darbs pārbaudīts no jauna: ${a.cites} atsauces, ${a.refsCount} avoti sarakstā, ${a.orphan.length} bez avota`, 'ok');
    if (['darbs', 'parskats', 'parbaude'].includes(current)) refresh();
    return true;
  } catch (e) { console.warn('reanalīze', e); if (manual) toast('Neizdevās pārbaudīt vēlreiz: ' + e.message, 'err'); return false; }
}
async function reanalyze() {
  if (!WORK?.units) return;
  const a = ACAD.analyze(WORK.units, { glossary: S.terms }); WORK.mainText = a.mainText; delete a.mainText; WORK.acad = a; await idb.put('docs', WORK);
}
Object.assign(ACT_EXTRA, {
  reanalyzeWork() { toast('Pārbauda darbu vēlreiz…', 'info'); refreshAnalysis(true); },
  async termAdd() { const t = $('#term-t').value.trim(); if (!t) return $('#term-t').focus(); S.terms = [...(S.terms || []), { id: uid(), term: t, variants: $('#term-v').value.split(',').map(x => x.trim()).filter(Boolean) }]; save(); await reanalyze(); refresh(); $('#term-t')?.focus(); },
  async termDel(el) { S.terms = S.terms.filter(t => t.id !== el.dataset.id); save(); await reanalyze(); refresh(); },
});

/* =========================================================
   LAPA: Aizstāvēšana — iespējamie jautājumi un prezentācijas plāns
   ========================================================= */
let defAI = null;
function defQuestions() {
  if (!WORK?.units?.length || typeof DEFENSE === 'undefined') return [];
  return DEFENSE.questions(WORK.units, WORK.acad, { max: 12 });
}
function defSents(t) { return String(t || '').replace(/[ \t]+/g, ' ').split(/(?<=[.!?])\s+|\n(?=\s*(?:Darba |Pētījuma |Uzdevumi|Metodes|Aktualitāte|Hipotēze)\S*)/).map(s => s.trim()).filter(s => s.length > 30 && s.length < 300); }
function defPlan() {
  const U = (WORK?.units || []).map(u => ({ l: String(u.label || ''), t: u.text || '' }));
  const find = re => U.find(u => re.test(u.l));
  const intro = find(/^ievad/i), conc = find(/secinājum|nobeigum/i), prop = find(/priekšlikum|ieteikum/i);
  const all = U.map(u => u.t).join('\n');
  // PDF darbam vienības ir lappuses — tad daļas meklē pēc virsrakstiem pašā tekstā
  const clean = all.replace(/[^\n]*(\.\s?){5,}[^\n]*\n?/g, '');  // bez satura rādītāja rindām ar punktiem
  const part = name => { const re = new RegExp('(^|\\n)\\s*' + name + '\\s*(\\n|$)', 'g'); let m, last = -1; while ((m = re.exec(clean))) last = m.index + m[0].length; if (last < 0) return ''; const rest = clean.slice(last); const nx = rest.search(/\n\s*(IZMANTOT|LITERATŪR|PIELIKUM|PRIEKŠLIKUM|SECINĀJUM|KOPSAVILKUM|SUMMARY)/u); return rest.slice(0, nx > 0 ? nx : 6000); };
  const iS = defSents(intro ? intro.t : part('IEVADS') || clean.slice(0, Math.max(3000, clean.length * 0.12)));
  const pick = re => iS.find(s => re.test(s)) || '';
  const chapters = (WORK?.headings || []).filter(h => (h.level || 1) === 1 && !/ievad|secinājum|priekšlikum|saturs|anotāc|literatūr|avot|pielikum|kopsavilk|summary|abstract/i.test(h.text || '')).map(h => h.text).slice(0, 6);
  const cS = defSents(conc ? conc.t : part('SECINĀJUMI')), pS = defSents(prop ? prop.t : part('PRIEKŠLIKUMI'));
  const t = S.profile?.title || 'Darba nosaukums';
  return [
    ['Titulslaids', [t, 'Autors, darba vadītājs, augstskola, gads'], '10 s — sasveicinies un nosauc tēmu.'],
    ['Aktualitāte', [pick(/aktual|problēm|nepieciešam/i) || 'Kāpēc šī tēma ir svarīga tieši tagad'], '1 min — viena problēma, viens skaitlis vai fakts.'],
    ['Mērķis un uzdevumi', [pick(/mērķ/i) || 'Darba mērķis', pick(/(darba |pētījuma )?uzdevumi\s*[:—–-]|uzdevumi ir\b/i) || 'Uzdevumi (3–5)'], '45 s — nolasi mērķi, uzdevumus pārstāsti.'],
    ['Pētījuma bāze un metodes', [pick(/(pētījuma |izmantotās |darba )metodes|metodes\s*[:—–-]/i) || 'Metodes', pick(/pētījuma bāze|bāze\s*[:—–-]|dalībniek|respondent|izlase/i) || 'Kas piedalījās, kur un kad'], '45 s — kā tu ieguvi datus.'],
    ...(chapters.length ? [['Teorētiskais pamatojums', chapters.slice(0, 3).map(x => x), '1 min — tikai galvenās atziņas, kas vajadzīgas rezultātu izpratnei.']] : []),
    ['Rezultāti (2–3 slaidi)', ['Galvenie dati diagrammās — katram slaidam viens secinājums virsrakstā', 'Skaitļi: n, %, salīdzinājums pirms/pēc'], '3–4 min — svarīgākā daļa.'],
    ['Secinājumi', cS.slice(0, 3).length ? cS.slice(0, 3) : ['Secinājumi pēc uzdevumiem'], '1 min — katram uzdevumam viens secinājums.'],
    ...(pS.length ? [['Priekšlikumi', pS.slice(0, 2), '30 s — kam un ko darīt.']] : []),
    ['Paldies', ['Paldies par uzmanību! Gatavs atbildēt uz jautājumiem.'], '5 s.'],
  ];
}
PAGES.aizstavesana = {
  render() {
    if (!WORK?.units?.length) return `<div class="page-head"><div><h1>Aizstāvēšana</h1><p>Iespējamie jautājumi un prezentācijas plāns</p></div></div>
      <section class="card"><div class="empty">Ieliec darba failu sadaļā <a href="#darbs" data-go="darbs">Mans darbs</a> — tad šeit būs jautājumi un prezentācijas plāns no tava darba.</div></section>`;
    const Q = defQuestions(), P = defPlan(), ans = S.defense?.ans || {}, ready = typeof aiReady === 'function' && aiReady();
    const done = Q.filter(q => (ans[q.q] || '').trim()).length;
    return `<div class="page-head"><div><h1>Aizstāvēšana</h1><p>${esc(WORK.name || '')} · ${Q.length} jautājumi · ${P.length} slaidi</p></div>
      <div class="head-actions"><button class="btn" data-act="defCopy">${ico('copy')} Kopēt visu</button></div></div>
    <div class="grid cols-2">
      <section class="card"><div class="card-head"><h2>${ico('help')} Iespējamie jautājumi</h2><span class="chip ${done === Q.length && Q.length ? 'ok' : 'acc'}">${done}/${Q.length} atbildēti</span></div>
        <p class="help" style="margin-bottom:10px">Jautājumi sastādīti no tava darba — mērķis, metodes, skaitļi, biežāk citētie avoti, secinājumi. Uzraksti īsu atbildi un pārrunā to skaļi.</p>
        <div class="stack">${Q.map((q, i) => `<div class="def-q"><b>${i + 1}. ${esc(q.q)}</b>${q.where ? ` <a href="#" class="small" data-act="defGo" data-w="${esc(q.where)}">[${esc(q.where)}]</a>` : ''}
          <textarea rows="2" class="def-ans" data-q="${esc(q.q)}" placeholder="Mana atbilde…">${esc(ans[q.q] || '')}</textarea></div>`).join('')}</div>
      </section>
      <section class="card"><div class="card-head"><h2>${ico('award')} Prezentācijas plāns</h2><span class="muted small">7–10 min</span></div>
        <p class="help" style="margin-bottom:10px">Saturs paņemts no tava ievada un secinājumiem. Pielāgo savām vadlīnijām un laikam.</p>
        <ol class="def-plan">${P.map(([h, pts, tip]) => `<li><b>${esc(h)}</b><ul>${pts.filter(Boolean).map(p => `<li>${esc(p.length > 220 ? p.slice(0, 218) + '…' : p)}</li>`).join('')}</ul><div class="small muted">${esc(tip)}</div></li>`).join('')}</ol>
      </section>
      <section class="card" style="grid-column:1/-1"><div class="card-head"><h2>${ico('sparkle')} Ar AI</h2>${ready ? '' : '<span class="muted small">pieslēdz AI sadaļā Iestatījumi</span>'}</div>
        <div class="row"><button class="btn ${ready ? 'primary' : ''}" data-act="defAI" data-k="slides" ${ready ? '' : 'disabled'}>${ico('sparkle')} Prezentācijas saturs pa slaidiem</button>
          <button class="btn" data-act="defAI" data-k="qa" ${ready ? '' : 'disabled'}>${ico('sparkle')} Komisijas jautājumi ar atbilžu ieteikumiem</button>
          <button class="btn" data-act="defAI" data-k="speech" ${ready ? '' : 'disabled'}>${ico('sparkle')} Runas teksts</button></div>
        ${ready ? '' : `<p class="help" style="margin-top:8px">Bez AI pieslēguma vari izmantot gatavās uzvednes sadaļā <a href="#riki" data-go="riki">Rīki → Aizstāvēšana</a>.</p>`}
        ${defAI ? `<div class="ai-out" style="margin-top:12px">${defAI.busy ? `<p class="muted">${ico('refresh')} AI gatavo…</p>` : defAI.error ? `<p class="err-text">${esc(defAI.error)}</p>` : `<div class="row" style="margin-bottom:8px"><b style="flex:1">${esc(defAI.title)}</b><button class="btn sm" data-act="defAICopy">${ico('copy')} Kopēt</button></div><div class="ai-md">${mdLite(defAI.text)}</div>`}</div>` : ''}
      </section>
    </div>`;
  },
  mount() {
    document.querySelectorAll('.def-ans').forEach(t => t.addEventListener('input', debounce(() => { S.defense = S.defense || {}; S.defense.ans = S.defense.ans || {}; S.defense.ans[t.dataset.q] = t.value; save(); }, 600)));
  },
};
Object.assign(ACT_EXTRA, {
  defGo(el, e) { e?.preventDefault?.(); if (typeof openWorkAt === 'function') openWorkAt(el.dataset.w); else location.hash = '#darbs'; },
  defCopy() {
    const Q = defQuestions(), ans = S.defense?.ans || {}, P = defPlan();
    const txt = 'IESPĒJAMIE JAUTĀJUMI\n' + Q.map((q, i) => `${i + 1}. ${q.q}${ans[q.q] ? '\n   Atbilde: ' + ans[q.q] : ''}`).join('\n') + '\n\nPREZENTĀCIJAS PLĀNS\n' + P.map(([h, pts], i) => `${i + 1}. ${h}\n` + pts.filter(Boolean).map(p => '   - ' + p).join('\n')).join('\n');
    copyText(txt);
  },
  async defAI(el) {
    if (!(typeof aiReady === 'function' && aiReady())) return;
    if (!S.settings.ai.consent) { if (!(await askOK(`Darba teksts tiks nosūtīts uz ${AI_PROVIDERS[aiCfg().provider].name}, izmantojot tavu atslēgu. Turpināt?`))) return; S.settings.ai.consent = Date.now(); save(); }
    if (!WORK?.mainText && lastVersion() && S.work.synced && S.account) await cloudWorkDown();
    const k = el.dataset.k, T = {
      slides: ['Prezentācijas saturs', 'Izveido 10–12 slaidu aizstāvēšanas prezentāciju šim darbam (7–10 min). Katram slaidam: virsraksts (kā secinājums), 3–4 īsi punkti, ieteicamā diagramma vai attēls un 2–3 teikumi, ko teikt. Rezultātiem izmanto darba skaitļus.'],
      qa: ['Komisijas jautājumi', 'Sagatavo 12 jautājumus, ko komisija varētu uzdot par šo darbu (metodes, dati, avoti, secinājumi, vājās vietas). Katram: jautājums, kāpēc to jautās, un īss atbildes ieteikums, balstīts tikai uz darba saturu.'],
      speech: ['Runas teksts', 'Uzraksti aizstāvēšanas runas tekstu (~7 min, ~900 vārdi) šim darbam, sadalītu pa slaidiem, dabiskā runas valodā, ar pārejām starp daļām. Izmanto tikai darba saturu un skaitļus.'],
    }[k];
    defAI = { busy: true }; refresh();
    try {
      const ctx = `\n\n=== DARBA KONTEKSTS ===\n${aiContext()}\n${(WORK?.mainText || '').slice(0, 150000)}`;
      const out = await aiAsk('Tu esi pieredzējis akadēmisko darbu vadītājs Latvijā un palīdzi studentam sagatavoties aizstāvēšanai. Atbildi latviski, strukturēti. Neizdomā datus, kuru darbā nav.', T[1] + ctx);
      defAI = { title: T[0], text: out }; track('ai_defense', { kind: k });
    } catch (e) { defAI = { error: e.message }; }
    if (current === 'aizstavesana') refresh();
  },
  defAICopy() { if (defAI?.text) copyText(defAI.text); },
});
