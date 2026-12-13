/* =========================================================
   MĀKONIS: Google pieteikšanās, sinhronizācija lietotāja paša
   Google Drive (slēptā lietotnes mapē), QR telefonam, GA4.
   Izstrādātājam serveris nav vajadzīgs — katrs lietotājs
   izmanto savu Google kontu un savu Drive vietu.
   ========================================================= */
const CFG = window.TERMINALIS_CONFIG || {};
const GOOGLE_ON = !!(CFG.googleClientId && /apps\.googleusercontent\.com$/.test(CFG.googleClientId));
const SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/drive.file';
const DRIVE = 'https://www.googleapis.com/drive/v3', UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const STATE_FILE = 'terminalis-state.json';
const LOCAL_ONLY = ['localMode', 'account', 'ui', 'pomo', 'fsName', 'chapters', 'activeChapter', 'srcQuery', 'srcFilter', 'srcSort', 'taskFilter', 'chkFilter', 'chkLevel', 'toolQuery', 'toolCat', 'structView'];
const SYNC_ARR = { scratchHist: 'id', tasks: 'id', sources: 'id', checklist: 'id', databases: 'id', radios: 'id', guidelines: 'id', 'work.versions': 'id', 'work.feedback': 'id', terms: 'id', toolsCustom: 'id' };
const hintParam = new URLSearchParams(location.search).get('hint') || '';
const isLocalDev = () => location.protocol === 'file:';
let gTok = null, gExp = 0, tokenClient = null, syncState = 'off', syncMsg = '', lastSync = 0, syncing = false, syncAgain = false, syncApplying = false, prevIds = null, pendingRemote = false;
const tokenValid = () => !!gTok && Date.now() < gExp;
const getP = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
const setP = (o, p, v) => { const ks = p.split('.'), last = ks.pop(); ks.reduce((x, k) => (x[k] = x[k] || {}), o)[last] = v; };
const clone = v => v === undefined ? v : JSON.parse(JSON.stringify(v));

/* ---------- Izmaiņu uzskaite (dzēsto ierakstu “kapakmeņi”) ---------- */
function collectIds() { const o = {}; for (const [p, k] of Object.entries(SYNC_ARR)) o[p] = new Set((getP(S, p) || []).map(x => x[k])); return o; }
function markChanged() {
  if (syncApplying || !S) return;
  S.meta = S.meta || { updatedAt: 0, lastRemote: 0, tomb: {} }; S.meta.tomb = S.meta.tomb || {};
  S.meta.updatedAt = Date.now();
  const cur = collectIds();
  if (prevIds) for (const p in prevIds) for (const id of prevIds[p]) if (!cur[p].has(id)) S.meta.tomb[id] = Date.now();
  prevIds = cur; scheduleSync();
}
const scheduleSync = debounce(() => { if (S.account && tokenValid()) syncNow(); else if (S.account && GOOGLE_ON) setSync('auth'); }, 3500);
function persistRaw() { if (noPersist) return; try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); } catch (e) { } }

/* ---------- Google pieteikšanās ---------- */
async function ensureGis() { if (!window.google?.accounts?.oauth2) await loadScript('https://accounts.google.com/gsi/client'); }
function requestToken() {
  if (window.WV_HOST === 'word' && window.Office?.context?.ui) return wordAuth();
  return new Promise(async (resolve, reject) => {
    try { await ensureGis(); } catch (e) { return reject(new Error('Neizdevās sazināties ar Google. Pārbaudi interneta savienojumu.')); }
    if (!tokenClient) tokenClient = google.accounts.oauth2.initTokenClient({ client_id: CFG.googleClientId, scope: SCOPES, callback: () => { } });
    tokenClient.callback = r => {
      if (r.error) return reject(new Error(r.error === 'access_denied' ? 'Pieslēgšanās tika atcelta.' : (r.error_description || r.error)));
      if (!google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/drive.appdata')) return reject(new Error('Netika atļauta piekļuve Google Drive. Mēģini vēlreiz un atstāj atzīmētu atļauju “skatīt un pārvaldīt lietotnes datus” — tur glabāsies tikai šī rīka dati.'));
      gTok = r.access_token; gExp = Date.now() + ((+r.expires_in || 3600) - 120) * 1000; resolve(gTok);
    };
    tokenClient.error_callback = e => reject(new Error(e.type === 'popup_closed' ? 'Google logs tika aizvērts. Mēģini vēlreiz.' : e.type === 'popup_failed_to_open' ? 'Pārlūks bloķēja Google logu — atļauj uznirstošos logus šai lapai.' : 'Neizdevās pieslēgties (' + e.type + ').'));
    tokenClient.requestAccessToken({ prompt: S.account ? '' : 'select_account', login_hint: S.account?.email || hintParam || undefined });
  });
}
async function gfetch(url, opt = {}) {
  if (!tokenValid()) throw Object.assign(new Error('auth'), { auth: true });
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), Authorization: 'Bearer ' + gTok } });
  if (r.status === 401) { gTok = null; throw Object.assign(new Error('auth'), { auth: true }); }
  if (!r.ok) {
    let reason = '', msg = '';
    try { const j = await r.json(); const e = j.error || {}; reason = (e.errors?.[0]?.reason) || (e.details || []).find(d => d.reason)?.reason || e.status || ''; msg = e.message || ''; } catch (e) { }
    console.warn('Drive', r.status, reason, msg);
    throw Object.assign(new Error(driveErrText(r.status, reason, msg)), { status: r.status, reason });
  }
  return r;
}
const CLOUD_PROJECT = (CFG.googleClientId || '').split('-')[0];
function driveErrText(status, reason, msg) {
  const R = String(reason);
  if (/accessNotConfigured|SERVICE_DISABLED/i.test(R) || /has not been used|is disabled/i.test(msg))
    return 'Google Cloud projektā nav ieslēgts Google Drive API. Administratoram: console.cloud.google.com → API un pakalpojumi → Bibliotēka → “Google Drive API” → Iespējot (projekts ' + CLOUD_PROJECT + '). Pēc 2–5 min mēģini vēlreiz.';
  if (/insufficient|SCOPE/i.test(R) || /insufficient/i.test(msg))
    return 'Google nedeva atļauju glabāt failus Drive. Izrakstīties un pieslēgties vēlreiz, Google logā atzīmējot VISAS atļaujas (arī “skatīt un pārvaldīt lietotnes datus”).';
  if (/storageQuota|quotaExceeded/i.test(R)) return 'Tavā Google Drive nav brīvas vietas. Atbrīvo vietu un mēģini vēlreiz.';
  if (/rateLimit|userRateLimit|RATE_LIMIT/i.test(R) || status === 429) return 'Google īslaicīgi ierobežoja pieprasījumus. Pagaidi minūti un mēģini vēlreiz.';
  if (status === 413) return 'Fails ir pārāk liels augšupielādei.';
  if (status === 403) return 'Google Drive atteica piekļuvi (403' + (R ? ', ' + R : '') + '). ' + (msg ? msg.slice(0, 160) : '');
  return 'Google Drive kļūda ' + status + (R ? ' (' + R + ')' : '');
}
async function sha(text) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 32); }

async function googleLogin(btn) {
  const err = $('#gate-err'); if (err) err.textContent = '';
  if (btn) { btn.disabled = true; btn.dataset.label = btn.innerHTML; btn.innerHTML = 'Pieslēdzas…'; }
  try {
    await requestToken();
    const info = await (await gfetch('https://www.googleapis.com/oauth2/v3/userinfo')).json();
    if (S.account && S.account.sub !== info.sub) {
      // cits konts šajā ierīcē — iepriekšējā konta dati netiek sajaukti
      const keepTheme = S.settings.theme; wipeAllProjectsLocal(); projInit(); S = defaultState(); S.settings.theme = keepTheme;
      for (const s of ['docs', 'files', 'snapshots']) await idb.clear(s); DOCS.clear(); WORK = null; renderProjSwitch();
    }
    S.localMode = false;
    S.account = { sub: info.sub, uid: await sha('terminalis:' + info.sub), email: info.email || '', name: info.name || info.email || 'Lietotājs', picture: info.picture || '', since: S.account?.since || Date.now() };
    persistRaw(); closeGate(); updateAcctChip();
    await syncNow(true);
    gaIdentify(); track('login', { method: 'Google' });
    toast(`Sveiks, ${S.account.name.split(' ')[0]}! Dati sinhronizējas ar tavu Google kontu.`);
    initConsent();
  } catch (e) {
    console.warn(e);
    if (err) err.textContent = e.message; else toast(e.message, 'err');
  } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = btn.dataset.label; } }
}
async function reconnect() { try { await requestToken(); await syncNow(true); } catch (e) { toast(e.message, 'err'); } }

/* ---------- Drive (appDataFolder) ---------- */
async function dFind(name) {
  const q = encodeURIComponent(`name='${name.replace(/'/g, "\\'")}'`);
  const r = await (await gfetch(`${DRIVE}/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime,size,appProperties)&pageSize=10`)).json();
  return (r.files || [])[0] || null;
}
async function dList() { const r = await (await gfetch(`${DRIVE}/files?spaces=appDataFolder&fields=files(id,name,size)&pageSize=1000`)).json(); return r.files || []; }
async function dRead(id, as = 'json') { const r = await gfetch(`${DRIVE}/files/${id}?alt=media`); return as === 'json' ? r.json() : r.blob(); }
async function dWrite(name, body, mime, id) {
  const blob = body instanceof Blob ? body : new Blob([body], { type: mime });
  if (blob.size > 4 * 1048576) return dResumable(name, blob, mime, id);
  if (id) { await gfetch(`${UPLOAD}/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': mime || 'application/octet-stream' }, body: blob }); return id; }
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify({ name, parents: ['appDataFolder'] })], { type: 'application/json' }));
  fd.append('file', blob);
  return (await (await gfetch(`${UPLOAD}/files?uploadType=multipart&fields=id`, { method: 'POST', body: fd })).json()).id;
}
async function dResumable(name, blob, mime, id) {
  const init = await gfetch(id ? `${UPLOAD}/files/${id}?uploadType=resumable` : `${UPLOAD}/files?uploadType=resumable&fields=id`, {
    method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime || 'application/octet-stream', 'X-Upload-Content-Length': String(blob.size) },
    body: JSON.stringify(id ? {} : { name, parents: ['appDataFolder'] }) });
  const loc = init.headers.get('Location'); if (!loc) throw new Error('Google Drive neatgrieza augšupielādes adresi');
  const r = await gfetch(loc, { method: 'PUT', headers: { 'Content-Type': mime || 'application/octet-stream' }, body: blob });
  return id || (await r.json()).id;
}
async function dDelete(id) { await gfetch(`${DRIVE}/files/${id}`, { method: 'DELETE' }).catch(() => { }); }
async function dPut(name, body, mime) { const f = await dFind(name); return dWrite(name, body, mime, f?.id); }

/* ---------- Sapludināšana ---------- */
const uniqBy = (arr, f) => { const s = new Set(); return arr.filter(x => { const k = f(x); if (s.has(k)) return false; s.add(k); return true; }); };
function mergeState(L, R) {
  const lt = L.meta?.updatedAt || 0, rt = R.meta?.updatedAt || 0;
  const rNewer = rt > lt || !L.meta?.lastRemote;
  const N = rNewer ? R : L, O = rNewer ? L : R;
  const out = clone(L);
  const tomb = { ...(L.meta?.tomb || {}) }; for (const [k, v] of Object.entries(R.meta?.tomb || {})) tomb[k] = Math.max(tomb[k] || 0, v);
  const cut = Date.now() - 120 * 864e5; for (const k in tomb) if (tomb[k] < cut) delete tomb[k];
  // piezīmes: ja abās ierīcēs teksts atšķiras, zaudētāja versija nonāk vēsturē (nekas nepazūd)
  if (L.scratch && R.scratch && L.scratch !== R.scratch) { const lose = N === R ? L.scratch : R.scratch; const h = (N.scratchHist || []).concat(O.scratchHist || []); if (!h.some(x => x.text === lose)) { (N.scratchHist = N.scratchHist || []).unshift({ id: 'm' + uid(), at: Date.now(), text: lose, why: 'no citas ierīces', dev: '' }); } }
  for (const k of ['profile', 'scratch', 'phrases', 'school', 'toolsHidden', 'cleanOpts']) if (N[k] !== undefined) out[k] = clone(N[k]);
  out.lastBackup = Math.max(L.lastBackup || 0, R.lastBackup || 0) || null;
  out.settings = { ...clone(O.settings || {}), ...clone(N.settings || {}) };
  out.settings.colors = clone((N.settings || {}).colors || out.settings.colors);
  // termiņš: lietotāja iestatītais vienmēr pārspēj veco automātisko
  const ls = L.settings || {}, rs = R.settings || {};
  const la = typeof ls.deadlineAt === 'number' ? ls.deadlineAt : -1, ra = typeof rs.deadlineAt === 'number' ? rs.deadlineAt : -1;
  if (la < 0 && ra < 0) { out.settings.deadline = ''; out.settings.deadlineSet = false; out.settings.deadlineAt = 0; }
  else { const src = la >= ra ? ls : rs; out.settings.deadline = src.deadlineSet ? src.deadline : ''; out.settings.deadlineSet = !!src.deadlineSet; out.settings.deadlineAt = Math.max(la, ra, 0); }
  for (const [p, key] of Object.entries(SYNC_ARR)) {
    const a = getP(N, p) || [], b = getP(O, p) || [], ids = new Set(a.map(x => x[key]));
    setP(out, p, clone([...a, ...b.filter(x => !ids.has(x[key]))].filter(x => !tomb[x[key]])));
  }
  out.checklist = uniqBy(out.checklist, c => c.generic ? 'g:' + c.text : c.id);
  out.databases = uniqBy(out.databases, d => norm(d.name));
  out.radios = uniqBy(out.radios, r => r.url);
  out.work = out.work || {};
  out.work.versions = uniqBy(out.work.versions || [], v => v.id).sort((x, y) => y.at - x.at).slice(0, 100);
  out.work.status = { ...((O.work || {}).status || {}), ...((N.work || {}).status || {}) };
  const ws = [L.work?.synced, R.work?.synced].filter(Boolean).sort((x, y) => y.at - x.at)[0]; out.work.synced = ws || null;
  out.scratchHist = uniqBy(out.scratchHist || [], x => x.id).sort((a, b) => b.at - a.at).slice(0, 60);
  out.searchLog = uniqBy([...(N.searchLog || []), ...(O.searchLog || [])], x => x.t + '|' + x.q).sort((a, b) => b.t - a.t).slice(0, 200);
  out.daily = {}; for (const k of new Set([...Object.keys(L.daily || {}), ...Object.keys(R.daily || {})])) {
    const x = (L.daily || {})[k] || {}, y = (R.daily || {})[k] || {};
    out.daily[k] = { start: Math.min(x.start ?? Infinity, y.start ?? Infinity) === Infinity ? 0 : Math.min(x.start ?? Infinity, y.start ?? Infinity), written: Math.max(x.written || 0, y.written || 0), pomos: Math.max(x.pomos || 0, y.pomos || 0), focus: Math.max(x.focus || 0, y.focus || 0) };
  }
  out.stats = {}; for (const k of new Set([...Object.keys(L.stats || {}), ...Object.keys(R.stats || {})])) out.stats[k] = Math.max((L.stats || {})[k] || 0, (R.stats || {})[k] || 0);
  out.ach = { ...(R.ach || {}), ...(L.ach || {}) }; for (const k in R.ach || {}) if (L.ach?.[k]) out.ach[k] = Math.min(L.ach[k], R.ach[k]);
  out.hintsSeen = { ...(R.hintsSeen || {}), ...(L.hintsSeen || {}) };
  const localUnsynced = lt > 0 && lt !== (L.meta?.lastRemote || 0);
  out.meta = { ...(L.meta || {}), tomb, updatedAt: localUnsynced ? Date.now() : Math.max(lt, rt) };
  return deepMerge(defaultState(), out);
}
const pickSync = st => { const o = {}; for (const k in st) if (!LOCAL_ONLY.includes(k)) o[k] = st[k]; return o; };
const isTyping = () => { const a = document.activeElement; return a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
const deviceName = () => { const u = navigator.userAgent; return /iPhone|iPad/.test(u) ? 'iPhone/iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Ierīce'; };

async function syncNow(manual) {
  if (!GOOGLE_ON || !S.account) return;
  if (!tokenValid()) return setSync('auth');
  if (!navigator.onLine) return setSync('offline');
  if (syncing) { syncAgain = true; return; }
  syncing = true; setSync('busy');
  try {
    S.meta = S.meta || { updatedAt: 0, lastRemote: 0, tomb: {} };
    await syncProjects();
    const f = await dFind(driveName(STATE_FILE)); let changed = false;
    if (f) {
      const remote = await dRead(f.id), rs = remote && remote.app === 'terminalis' ? remote.state : null;
      if (rs && rs.meta && rs.meta.updatedAt && rs.meta.updatedAt !== S.meta.lastRemote) {
        const merged = mergeState(S, rs); syncApplying = true; S = merged; syncApplying = false; changed = true;
      }
    }
    if (!f || changed || S.meta.updatedAt !== S.meta.lastRemote) {
      const payload = JSON.stringify({ app: 'terminalis', v: 1, at: Date.now(), device: deviceName(), state: pickSync(S) });
      await dWrite(driveName(STATE_FILE), payload, 'application/json', f?.id);
    }
    S.meta.lastRemote = S.meta.updatedAt; persistRaw(); prevIds = collectIds();
    lastSync = Date.now(); setSync('ok');
    if (changed) { applyTheme(); trackWords(); if (isTyping()) pendingRemote = true; else refresh(); }
    if (manual === true && changed) toast('Dati atjaunināti no citas ierīces');
  } catch (e) {
    syncApplying = false;
    if (e.auth) setSync('auth'); else { console.warn('sync', e); setSync(navigator.onLine ? 'error' : 'offline', e.message); }
  } finally { syncing = false; if (syncAgain) { syncAgain = false; scheduleSync(); } }
}
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRemote && !isTyping()) { pendingRemote = false; refresh(); } }, 300));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S?.account) { if (tokenValid()) syncNow(); else setSync('auth'); } });
window.addEventListener('online', () => { if (S?.account && tokenValid()) syncNow(); });
setInterval(() => { if (document.visibilityState === 'visible' && S?.account && tokenValid() && !syncing) syncNow(); }, 45000);

/* ---------- Statuss ---------- */
function setSync(st, msg = '') { syncState = st; syncMsg = msg; updateSyncUI(); }
function syncLabel() {
  if (!GOOGLE_ON || !S.account) return null;
  return { busy: 'Sinhronizē…', ok: `Sinhronizēts ${lastSync ? new Date(lastSync).toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit' }) : ''}`, auth: 'Pieskaries, lai sinhronizētu', offline: 'Bezsaistē — saglabāts ierīcē', error: 'Sinhronizācijas kļūda', off: 'Sinhronizācija' }[syncState] || 'Sinhronizācija';
}
function syncStripHTML() {
  if (GOOGLE_ON && S.account && syncState === 'error' && syncMsg) return `<div class="sync-strip err" id="sync-strip">${ico('alert')}<span><b>Sinhronizācija neizdevās.</b> ${esc(syncMsg)}</span><button class="btn sm" data-act="cloudSync">Mēģināt vēlreiz</button></div>`;
  if (!GOOGLE_ON || !S.account || syncState !== 'auth') return '';
  return `<div class="sync-strip" id="sync-strip">${ico('refresh')}<span><b>Sinhronizācija apturēta.</b> Lai redzētu izmaiņas no citām ierīcēm un saglabātu šīs, apstiprini savu Google kontu.</span><button class="btn sm primary" data-act="cloudReconnect">Turpināt kā ${esc((S.account.name || '').split(' ')[0])}</button></div>`;
}
function updateSyncUI() {
  paintConn();
  const l = syncLabel(), t = $('#save-text'), d = $('#save-dot');
  if (l && t) { t.textContent = l; if (d) { d.classList.toggle('busy', syncState === 'busy' || syncState === 'auth'); d.style.background = syncState === 'error' ? 'var(--red)' : ''; } }
  const main = $('#main'); if (!main) return;
  const old = $('#sync-strip'), html = syncStripHTML();
  if (old) old.remove(); if (html) main.insertAdjacentHTML('afterbegin', html);
}

/* ---------- Pieteikšanās ekrāns ---------- */
function gateHTML() {
  const local = isLocalDev();
  if (!GOOGLE_ON) return `<div class="gate-card">
    <div class="gate-logo">${$('.brand-mark')?.innerHTML || ''}</div>
    <h1>WriteVibe</h1><p class="gate-sub">Akadēmiskā darba panelis</p>
    <button class="gate-btn google" data-act="googleNotReady">${ico('link')} <span>Pieslēgties ar Google</span></button>
    <div class="warn-box" style="text-align:left;margin-top:14px">${ico('alert')}<div><b>Google pieslēgšanās vēl tiek iestatīta.</b> Administratoram jāieraksta Google Client ID failā <code>config.js</code> (sk. README “Google iestatīšana”). Pēc tam šī poga pieslēgs tavu Google kontu un dati sinhronizēsies visās ierīcēs.</div></div>
    <button class="btn ghost" data-act="gateLocal" style="margin-top:6px">Pagaidām turpināt bez pieslēgšanās (dati tikai šajā ierīcē)</button>
    <ul class="gate-list">
      <li>${ico('shield')}<span>Pēc pieslēgšanās dati glabāsies <b>tavā Google Drive</b> slēptā mapē.</span></li>
      <li>${ico('refresh')}<span><b>Visas tavas ierīces</b> rādīs to pašu.</span></li>
    </ul>
    <p class="gate-foot"><a href="privacy.html" target="_blank" rel="noopener">Privātuma politika</a> · CADET.LV</p>
  </div>`;
  return `<div class="gate-card">
    <div class="gate-logo">${$('.brand-mark')?.innerHTML || ''}</div>
    <h1>WriteVibe</h1><p class="gate-sub">Akadēmiskā darba panelis</p>
    ${local ? `<div class="warn-box" style="text-align:left">${ico('alert')}<div>Panelis atvērts no faila datorā. Google pieslēgšanās darbojas tikai, ja WriteVibe atvērts no interneta adreses.</div></div><button class="btn primary gate-btn" data-act="gateLocal">Turpināt bez sinhronizācijas</button>` :
      `<button class="gate-btn google" data-act="googleLogin">${ico('link')} <span>Pieslēgties ar Google</span></button>
    <p class="gate-err" id="gate-err" role="alert"></p>`}
    <ul class="gate-list">
      <li>${ico('shield')}<span>Tavi dati glabājas <b>tavā Google Drive</b> slēptā mapē. Neviens cits tos neredz.</span></li>
      <li>${ico('refresh')}<span><b>Visas tavas ierīces</b> — dators, telefons, planšete — rāda to pašu.</span></li>
      <li>${ico('check')}<span>Nav jāizdomā parole. Pietiek ar <b>vienu klikšķi</b>.</span></li>
    </ul>
    <p class="gate-foot">Pieslēdzoties tu piekrīti <a href="privacy.html" target="_blank" rel="noopener">privātuma politikai</a>. · CADET.LV</p>
  </div>`;
}
function showGate() { if ($('#gate')) return; const g = document.createElement('div'); g.id = 'gate'; g.setAttribute('role', 'dialog'); g.innerHTML = gateHTML(); document.body.appendChild(g); document.body.classList.add('gated'); }
function closeGate() { const g = $('#gate'); if (g) { g.classList.add('out'); setTimeout(() => g.remove(), 400); } document.body.classList.remove('gated'); }

/* ---------- Lielie faili pēc pieprasījuma ---------- */
let workUpBusy = false;
async function cloudWorkUp(auto) {
  if (!tokenValid()) { if (auto) return; try { await requestToken(); } catch (e) { return toast(e.message, 'err'); } }
  if (workUpBusy) return; workUpBusy = true;
  const f = await idb.get('files', workFileId()); if (!f?.blob || !WORK) return toast('Nav darba faila, ko sinhronizēt', 'err');
  toast(auto ? 'Saglabā darbu tavā Google Drive, lai tas būtu arī telefonā…' : 'Augšupielādē darbu tavā Google Drive…', 'info');
  try {
    await dPut(driveName('terminalis-work.bin'), f.blob, f.blob.type || 'application/octet-stream');
    const at = Date.now(); WORK.syncedAt = at;
    await dPut(driveName('terminalis-work.json'), JSON.stringify({ ...WORK, fileName: f.name }), 'application/json');
    await idb.put('docs', WORK);
    S.work.synced = { name: WORK.name, at, vid: lastVersion()?.id || '' }; save(); track('sync_files', { type: 'work' });
    toast('Darbs saglabāts Google Drive — pieejams arī citās tavās ierīcēs'); refresh();
  } catch (e) { toast(e.auth ? 'Jāapstiprina Google konts vēlreiz' : 'Neizdevās augšupielādēt: ' + e.message, 'err'); }
  finally { workUpBusy = false; }
}
async function cloudWorkDown() {
  if (!tokenValid()) { try { await requestToken(); } catch (e) { toast(e.message, 'err'); return false; } }
  toast('Lejupielādē darbu no Google Drive…');
  try {
    const fj = await dFind(driveName('terminalis-work.json')), fb = await dFind(driveName('terminalis-work.bin')); if (!fj || !fb) throw new Error('fails nav atrasts');
    const data = await dRead(fj.id), blob = await dRead(fb.id, 'blob');
    const file = new File([blob], data.fileName || data.name || 'darbs', { type: blob.type });
    WORK = { ...data, id: workDocId(), syncedAt: S.work.synced?.at || data.syncedAt, addedAt: Date.now() }; delete WORK.fileName;
    await idb.put('docs', WORK); await idb.put('files', { id: workFileId(), name: file.name, blob: file });
    toast('Darbs lejupielādēts šajā ierīcē'); refresh(); return true;
  } catch (e) { toast('Neizdevās lejupielādēt: ' + e.message, 'err'); return false; }
}
async function cloudGuideUp(id) {
  if (!tokenValid()) { try { await requestToken(); } catch (e) { return toast(e.message, 'err'); } }
  const d = DOCS.get(id), f = await idb.get('files', id), g = S.guidelines.find(x => x.id === id); if (!d || !g) return;
  toast(`Augšupielādē “${d.name}”…`);
  try { await dPut(`terminalis-guide-${id}.json`, JSON.stringify(d), 'application/json'); if (f?.blob) await dPut(`terminalis-guide-${id}.bin`, f.blob, f.blob.type || 'application/octet-stream'); g.cloud = Date.now(); save(); track('sync_files', { type: 'guide' }); toast('Dokuments pieejams citās ierīcēs'); refresh(); }
  catch (e) { toast('Neizdevās: ' + e.message, 'err'); }
}
async function cloudGuideDown(id) {
  if (!tokenValid()) { try { await requestToken(); } catch (e) { return toast(e.message, 'err'); } }
  try {
    const fj = await dFind(`terminalis-guide-${id}.json`); if (!fj) throw new Error('nav atrasts Drive');
    const d = await dRead(fj.id); await idb.put('docs', d); DOCS.set(id, d);
    const fb = await dFind(`terminalis-guide-${id}.bin`); if (fb) { const b = await dRead(fb.id, 'blob'); await idb.put('files', { id, name: d.name, blob: new File([b], d.name, { type: b.type }) }); }
    toast(`Lejupielādēts: ${d.name}`); refresh();
  } catch (e) { toast('Neizdevās: ' + e.message, 'err'); }
}
async function cloudGuideDelete(id) { if (!tokenValid()) return; for (const n of [`terminalis-guide-${id}.json`, `terminalis-guide-${id}.bin`]) { const f = await dFind(n).catch(() => null); if (f) await dDelete(f.id); } }

/* ---------- QR telefonam ---------- */
async function showPhoneQR() {
  const url = `${location.origin}${location.pathname}${S.account?.email ? '?hint=' + encodeURIComponent(S.account.email) : ''}`;
  let svg = '';
  try { if (!window.qrcode) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'); const q = qrcode(0, 'M'); q.addData(url); q.make(); svg = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); } catch (e) { svg = ''; }
  track('qr_open');
  openModal({ narrow: true, title: 'Atvērt telefonā', body: `<div class="qr-wrap">${svg ? `<div class="qr">${svg}</div>` : `<p class="muted">QR kodu neizdevās izveidot (vajag internetu). Atver telefonā šo adresi:</p>`}
    <ol class="qr-steps"><li>Atver telefona <b>kameru</b> un pavērs to pret kodu.</li><li>Uzspied uz saites, kas parādās.</li><li>Spied <b>“Pieslēgties ar Google”</b> un izvēlies <b>${esc(S.account?.email || 'to pašu kontu')}</b>.</li><li>Gatavs — redzēsi tos pašus datus. Ieteicams: pārlūka izvēlnē <b>“Pievienot sākuma ekrānam”</b>.</li></ol>
    <div class="row nowrap" style="margin-top:8px"><input value="${esc(url)}" readonly style="font-size:13px"><button class="btn sm" data-act="copyPlain" data-text="${esc(url)}">${ico('copy')}</button></div></div>` });
}

/* ---------- Google Analytics 4 (tikai ar piekrišanu) ---------- */
const CONSENT_KEY = 'terminalis_consent';
const consent = () => { try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; } };
const GA_ON = () => !!CFG.gaMeasurementId && /^G-[A-Z0-9]+$/.test(CFG.gaMeasurementId);
function initConsent() {
  if (!GA_ON() || document.body.classList.contains('gated')) return;
  const c = consent(); if (c === 'yes') loadGA(); else if (c === null) showConsent();
}
function showConsent() {
  if ($('#consent')) return;
  const el = document.createElement('div'); el.id = 'consent'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="consent-ico">${ico('target')}</div><div class="consent-body"><b>Palīdzi uzlabot WriteVibe</b><p>Vai drīkstam anonīmi skaitīt, kuras sadaļas tiek lietotas? Tam izmanto Google Analytics un sīkdatnes. Tavs darbs, piezīmes un e-pasts netiek sūtīti. <a href="privacy.html" target="_blank" rel="noopener">Vairāk</a></p></div>
    <div class="consent-acts"><button class="btn sm primary" data-act="consentYes">Piekrītu</button><button class="btn sm" data-act="consentNo">Nē, paldies</button></div>`;
  document.body.appendChild(el);
}
function setConsent(v) {
  try { localStorage.setItem(CONSENT_KEY, v); } catch (e) { }
  $('#consent')?.remove();
  if (v === 'yes') { loadGA(); toast('Paldies! Statistika palīdzēs uzlabot rīku.'); }
  else if (window.gtag) { document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^_ga/.test(n)).forEach(n => { document.cookie = `${n}=; Max-Age=0; path=/`; document.cookie = `${n}=; Max-Age=0; path=/; domain=${location.hostname}`; }); location.reload(); }
}
function loadGA() {
  if (!GA_ON() || window.__gaLoaded) return; window.__gaLoaded = true;
  window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', CFG.gaMeasurementId, { send_page_view: false, cookie_flags: 'SameSite=Lax;Secure', ...(S.account?.uid ? { user_id: S.account.uid } : {}) });
  loadScript('https://www.googletagmanager.com/gtag/js?id=' + CFG.gaMeasurementId).catch(() => { });
  trackPage();
}
function gaIdentify() { if (window.gtag && consent() === 'yes' && S.account?.uid) gtag('config', CFG.gaMeasurementId, { send_page_view: false, user_id: S.account.uid }); }
function track(ev, p = {}) { try { if (window.gtag && consent() === 'yes') gtag('event', ev, p); } catch (e) { } }
function trackPage() { track('page_view', { page_title: PAGE_TITLES[current] || current, page_location: location.origin + location.pathname + '#' + current }); }

/* ---------- Konta kartīte iestatījumos ---------- */
function accountCardHTML() {
  if (!GOOGLE_ON) return `<section class="card" style="grid-column:1/-1"><div class="card-head"><h2>${ico('refresh')} Sinhronizācija ar Google</h2><span class="chip">Nav iestatīta</span></div>
    <p class="small">Šajā paneļa versijā Google pieslēgšanās vēl nav ieslēgta, tāpēc dati glabājas tikai šajā pārlūkā. <span class="muted">Administratoram: ieraksti Google Client ID failā <code>config.js</code> (sk. README “Google iestatīšana”).</span></p></section>`;
  if (!S.account) return '';
  const a = S.account, ga = GA_ON();
  return `<section class="card" style="grid-column:1/-1"><div class="card-head"><h2>${ico('refresh')} Konts un sinhronizācija</h2><span class="chip ${syncState === 'ok' ? 'ok' : syncState === 'error' ? 'err' : 'warn'}">${esc(syncLabel() || '')}</span></div>
    <div class="acct">
      ${a.picture ? `<img src="${esc(a.picture)}" alt="" referrerpolicy="no-referrer" class="acct-pic">` : `<span class="acct-pic acct-ini">${esc((a.name || '?')[0])}</span>`}
      <div style="flex:1;min-width:0"><b style="font-size:16px">${esc(a.name)}</b><div class="muted small">${esc(a.email)}</div><div class="help">Dati glabājas tavā Google Drive slēptā lietotnes mapē. Pēdējā sinhronizācija: ${lastSync ? fmtDT(lastSync) : '—'}</div></div>
      <div class="row"><button class="btn sm primary" data-act="cloudSync">${ico('refresh')} Sinhronizēt tagad</button><button class="btn sm" data-act="cloudQR">${ico('upload', 'style="transform:rotate(90deg)"')} Atvērt telefonā</button></div>
    </div>
    <hr class="sep">
    <div class="grid cols-2">
      <div class="stack" style="gap:6px"><b class="small">Kas sinhronizējas automātiski</b><p class="small muted">Progress, versiju vēsture, uzdevumi, piezīmes, vadītāja piezīmes, avoti, prasības, datu bāzes, iestatījumi un krāsas.</p>
        <b class="small" style="margin-top:6px">Pēc pieprasījuma (ar pogu)</b><p class="small muted">Darba fails (“Mans darbs”) un vadlīniju dokumenti — pie katra ir poga ☁.</p></div>
      <div class="stack" style="gap:8px">
        ${ga ? `<label class="row nowrap small"><input type="checkbox" data-act="consentToggle" ${consent() === 'yes' ? 'checked' : ''}> Atļaut anonīmu lietošanas statistiku (Google Analytics)</label>` : ''}
        <div class="row"><button class="btn sm" data-act="cloudLogout">Izrakstīties</button><button class="btn sm danger" data-act="cloudWipe">${ico('trash')} Dzēst manus datus no Google Drive</button></div></div>
    </div></section>`;
}

/* ---------- Darbības ---------- */
Object.assign(ACT_EXTRA, {
  googleLogin(el) { googleLogin(el); },
  pillClick() { if (S.account && !tokenValid()) reconnect(); else go('iestatijumi'); },
  gateLocal() { S.localMode = true; persistRaw(); closeGate(); initConsent(); updateAcctChip(); },
  googleNotReady() { toast('Google pieslēgšanās vēl nav iestatīta — administratoram jāaizpilda config.js', 'err'); },
  acctChip() { if (S.account) go('iestatijumi'); else { S.localMode = false; showGate(); } },
  cloudReconnect() { reconnect(); },
  cloudSync() { if (tokenValid()) syncNow(true); else reconnect(); },
  cloudQR() { showPhoneQR(); },
  cloudWorkUp() { cloudWorkUp(); }, cloudWorkDown() { cloudWorkDown(); },
  cloudGuideUp(el) { cloudGuideUp(el.dataset.id); }, cloudGuideDown(el) { cloudGuideDown(el.dataset.id); },
  consentYes() { setConsent('yes'); }, consentNo() { setConsent('no'); },
  consentToggle(el) { setConsent(el.checked ? 'yes' : 'no'); },
  cloudLogout() {
    openModal({ narrow: true, title: 'Izrakstīties', body: `<p>Tavi dati paliek tavā Google Drive — pieslēdzoties vēlreiz, tie atgriezīsies.</p><p class="muted small" style="margin-top:8px">Ja šis ir <b>kopīgs vai svešs dators</b>, izvēlies “notīrīt šo ierīci”, lai te nepaliktu tavs darbs un piezīmes.</p>`,
      foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn" data-act="logoutKeep">Izrakstīties</button><button class="btn danger" data-act="logoutWipe">Izrakstīties un notīrīt šo ierīci</button>` });
  },
  async logoutKeep() { await doLogout(false); }, async logoutWipe() { await doLogout(true); },
  async cloudWipe() {
    if (!(await askOK('Dzēst VISUS WriteVibe datus no tava Google Drive? Šajā ierīcē dati paliks, bet citas ierīces tos vairs nesaņems.'))) return;
    if (!tokenValid()) { try { await requestToken(); } catch (e) { return toast(e.message, 'err'); } }
    try { for (const f of await dList()) await dDelete(f.id); S.meta.lastRemote = 0; S.work.synced = null; S.guidelines.forEach(g => delete g.cloud); persistRaw(); toast('Dati izdzēsti no Google Drive'); refresh(); }
    catch (e) { toast('Neizdevās: ' + e.message, 'err'); }
  },
});
async function doLogout(wipe) {
  closeModal();
  if (tokenValid()) { try { await syncNow(); } catch (e) { } try { google.accounts.oauth2.revoke(gTok, () => { }); } catch (e) { } }
  gTok = null; gExp = 0;
  if (wipe) { wipeAllProjectsLocal(); for (const s of ['docs', 'files', 'snapshots']) await idb.clear(s); location.reload(); return; }
  S.account = null; persistRaw(); location.reload();
}

/* ---------- Palaišana ---------- */
function updateAcctChip() {
  const el = $('#acct-chip'); if (!el) return;
  const a = S.account;
  el.innerHTML = a ? `${a.picture ? `<img src="${esc(a.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="ac-ini">${esc((a.name || '?')[0])}</span>`}<span class="ac-nm"><b>${esc(a.name)}</b><small>${esc(a.email)}</small></span>`
    : `<span class="ac-ini g">${ico('link')}</span><span class="ac-nm"><b>Pieslēgties ar Google</b><small>${GOOGLE_ON ? 'sinhronizēt visās ierīcēs' : 'vēl tiek iestatīts'}</small></span>`;
  el.title = a ? 'Konts un sinhronizācija' : 'Pieslēgties ar Google';
}
function initCloud() {
  prevIds = collectIds(); updateAcctChip();
  if (!S.account && (!S.localMode || (GOOGLE_ON && !isLocalDev()))) { showGate(); return; }
  if (!GOOGLE_ON || !S.account) { initConsent(); return; }
  setSync('auth'); initConsent();
}
