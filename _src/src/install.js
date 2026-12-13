/* =========================================================
   INSTALĒŠANA (PWA) + SAVIENOJUMA JOSLA (kā E-VAM)
   ========================================================= */
let deferredInstall = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; updateInstallBtn(); if (current === 'instalet') refresh(); });
window.addEventListener('appinstalled', () => { deferredInstall = null; updateInstallBtn(); track('app_installed'); toast('WriteVibe instalēts! Atver to no sākuma ekrāna vai lietotņu saraksta.'); if (current === 'instalet') refresh(); });

function deviceInfo() {
  const u = navigator.userAgent, iPadOS = /Macintosh/.test(u) && navigator.maxTouchPoints > 1;
  const os = /iPhone|iPod/.test(u) ? 'ios' : (/iPad/.test(u) || iPadOS) ? 'ipad' : /Android/.test(u) ? 'android' : /Windows/.test(u) ? 'windows' : /Mac/.test(u) ? 'mac' : /CrOS/.test(u) ? 'chromeos' : /Linux/.test(u) ? 'linux' : 'other';
  const br = /EdgA?\//.test(u) ? 'edge' : /SamsungBrowser/.test(u) ? 'samsung' : /OPR\/|Opera/.test(u) ? 'opera' : /Firefox|FxiOS/.test(u) ? 'firefox' : /CriOS|Chrome/.test(u) ? 'chrome' : /Safari/.test(u) ? 'safari' : 'other';
  return { os, br };
}
const INSTALL_GUIDES = [
  { id: 'ios', title: 'iPhone', icon: '📱', match: d => d.os === 'ios', steps: [
    '<b>Safari (iOS 26):</b> atver šo lapu. Apakšā, pa labi no adreses joslas, spied <b>•••</b> (trīs punkti).',
    'Izvēlnē spied <b>Kopīgot</b> (“Share”).',
    'Kopīgošanas logā ritini uz leju un spied <b>Pievienot sākuma ekrānam</b> (“Add to Home Screen”).',
    'Atstāj ieslēgtu <b>Atvērt kā tīmekļa lietotni</b> (“Open as Web App”) un augšā spied <b>Pievienot</b> (“Add”).',
    '<b>Chrome iPhone:</b> adreses joslas labajā malā spied <b>Kopīgot</b> ikonu (kvadrāts ar bultiņu) → ritini uz leju → <b>Pievienot sākuma ekrānam</b> → <b>Pievienot</b>.',
    'Ja sarakstā nav “Pievienot sākuma ekrānam” (bieži Chrome): kopīgošanas loga <b>pašās beigās</b> spied <b>Rediģēt darbības…</b> (“Edit Actions…”), atrodi <b>Pievienot sākuma ekrānam</b> (“Add to Home Screen”), spied zaļo <b>+</b> un <b>Gatavs</b> (“Done”). Tagad tas būs sarakstā. Vecākā iOS (līdz 18) Safari pogu <b>Kopīgot</b> (kvadrāts ar bultiņu) redzi uzreiz apakšējā joslā.',
    'Atver <b>WriteVibe</b> no sākuma ekrāna un pieslēdzies ar to pašu Google kontu — dati parādīsies paši.'] },
  { id: 'ipad', title: 'iPad', icon: '📱', match: d => d.os === 'ipad', steps: [
    '<b>Safari (iPadOS 26):</b> spied <b>•••</b> pie adreses joslas → <b>Kopīgot</b>. Vecākā versijā — <b>Kopīgot</b> ikonu augšā labajā pusē.',
    'Ritini uz leju → <b>Pievienot sākuma ekrānam</b>, atstāj ieslēgtu <b>Atvērt kā tīmekļa lietotni</b> → <b>Pievienot</b>.',
    '<b>Chrome iPad:</b> adreses joslā spied <b>Kopīgot</b> ikonu → <b>Pievienot sākuma ekrānam</b> → <b>Pievienot</b>.',
    'Atver WriteVibe no sākuma ekrāna un pieslēdzies ar savu Google kontu.'] },
  { id: 'android', title: 'Android telefons vai planšete', icon: '🤖', match: d => d.os === 'android', steps: [
    'Atver šo lapu <b>Chrome</b> (der arī Samsung Internet vai Edge).',
    'Ja apakšā parādās <b>Instalēt WriteVibe</b> — spied to. Vai arī spied pogu <b>Instalēt</b> šajā lapā augšā.',
    'Citādi spied <b>⋮</b> (augšā labajā stūrī) → <b>Instalēt lietotni</b> vai <b>Pievienot sākuma ekrānam</b>.',
    'Apstiprini <b>Instalēt</b>. Ikona parādīsies sākuma ekrānā un lietotņu sarakstā.',
    'Atver WriteVibe un pieslēdzies ar to pašu Google kontu.'] },
  { id: 'windows', title: 'Windows dators', icon: '💻', match: d => d.os === 'windows' || d.os === 'linux' || d.os === 'chromeos', steps: [
    'Atver šo lapu <b>Chrome</b> vai <b>Microsoft Edge</b>.',
    'Adreses joslas labajā malā spied <b>instalēšanas ikonu</b> (monitors ar bultiņu) vai pogu <b>Instalēt</b> šajā lapā.',
    'Edge: <b>…</b> → <b>Lietojumprogrammas</b> → <b>Instalēt šo vietni kā lietojumprogrammu</b>. Chrome: <b>⋮</b> → <b>Saglabāt un kopīgot</b> → <b>Instalēt lapu kā lietotni</b>.',
    'WriteVibe atvērsies atsevišķā logā un parādīsies Sākt izvēlnē. Vari to piespraust uzdevumjoslai.'] },
  { id: 'mac', title: 'Mac dators', icon: '🖥️', match: d => d.os === 'mac', steps: [
    '<b>Safari</b> (macOS Sonoma 14+): izvēlne <b>Fails</b> → <b>Pievienot dokam</b> (“Add to Dock”) → <b>Pievienot</b>.',
    '<b>Chrome</b> vai <b>Edge</b>: adreses joslā spied instalēšanas ikonu vai <b>⋮</b> → <b>Saglabāt un kopīgot</b> → <b>Instalēt lapu kā lietotni</b>.',
    'WriteVibe parādīsies dokā un mapē Programmas (Chrome lietotnes).'] },
];
function installCardsHTML() {
  const d = deviceInfo(), mine = INSTALL_GUIDES.find(g => g.match(d));
  const ffDesk = d.br === 'firefox' && !['android', 'ios', 'ipad'].includes(d.os);
  const order = mine ? [mine, ...INSTALL_GUIDES.filter(g => g !== mine)] : INSTALL_GUIDES;
  return `${ffDesk ? warnBox('Firefox datorā lietotnes instalēšanu neatbalsta. Atver šo adresi <b>Chrome</b> vai <b>Edge</b> un instalē tur — dati sinhronizēsies caur tavu Google kontu.') : ''}
    <div class="inst-grid">${order.map(g => `<section class="card inst ${g === mine ? 'mine' : ''}"><div class="card-head"><h2><span class="inst-ico">${g.icon}</span> ${g.title}</h2>${g === mine ? '<span class="chip ok">tava ierīce</span>' : ''}</div><ol class="inst-steps">${g.steps.map(s => `<li>${s}</li>`).join('')}</ol></section>`).join('')}</div>`;
}
PAGES.instalet = {
  render() {
    const st = isStandalone();
    return `<div class="page-head"><div><h1>Instalēt lietotni</h1><p class="sub">WriteVibe var uzstādīt kā lietotni telefonā, planšetē un datorā — ar savu ikonu, atsevišķā logā un ātrāk atveramu.</p></div>
      <div class="head-actions">${st ? `<span class="chip ok" style="font-size:14px;padding:8px 12px">${ico('check')} Tu jau lieto instalēto lietotni</span>` : deferredInstall ? `<button class="btn primary" data-act="installApp">${ico('download')} Instalēt WriteVibe</button>` : ''}</div></div>
      <div class="inst-hero card"><img src="icons/icon-192.png" alt="" width="72" height="72"><div><b>WriteVibe</b><p class="muted small">Pēc instalēšanas atver lietotni un <b>pieslēdzies ar to pašu Google kontu</b>, ar kuru strādā šeit. Darbi, avoti, uzdevumi un progress parādīsies automātiski, jo tie sinhronizējas caur <b>tavu Google Drive</b>. Lietotne aizņem maz vietas un atjaunojas pati.</p></div></div>
      ${installCardsHTML()}
      ${wordGuideHTML()}
      <section class="card" style="margin-top:16px"><div class="card-head"><h2>${ico('help')} Biežāk uzdotie jautājumi</h2></div><ul class="inst-faq">
        <li><b>Vai jāmaksā vai jāreģistrējas veikalā?</b> Nē. Lietotne tiek uzstādīta tieši no šīs lapas, bez App Store vai Google Play.</li>
        <li><b>Kā noņemt?</b> Kā jebkuru lietotni: telefonā turi ikonu → <i>Noņemt</i>; datorā lietotnes logā <b>⋮</b> → <i>Atinstalēt</i>. Tavi dati paliek tavā Google Drive.</li>
        <li><b>Ikona izskatās citādi?</b> Daži telefoni ikonu apgriež pēc savas formas (aplis, kvadrāts) vai tonē tumšajā režīmā — zīme “W” ar pildspalvu paliek skaidri redzama.</li>
        <li><b>Vai darbojas bez interneta?</b> Lietotne atveras un dati ir redzami arī bezsaistē. Izmaiņas sinhronizēsies, kad atgriezīsies internets — to rāda savienojuma josla augšā.</li></ul></section>`;
  },
};
function updateInstallBtn() { const b = $('#install-btn'); if (b) b.hidden = isStandalone(); }
Object.assign(ACT_EXTRA, {
  async appReload() {
    document.body.classList.add('reloading');
    try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); } catch (e) { }
    if (S.account && typeof tokenValid === 'function' && tokenValid()) { try { await Promise.race([syncNow(), new Promise(r => setTimeout(r, 2500))]); } catch (e) { } }
    try { (await navigator.serviceWorker?.getRegistration())?.update(); } catch (e) { }
    sessionStorage.setItem('terminalis_switched', 'reload');
    location.reload();
  },
  saveDeadline() { const v = $('#dl-in')?.value; if (!v) return toast('Izvēlies datumu un laiku', 'err'); setDeadlineValue(v); save(); toast('Termiņš saglabāts'); refresh(); },
  setDeadline() { openModal({ narrow: true, title: 'Iesniegšanas termiņš', body: `<label class="f">Datums un laiks<input type="datetime-local" id="dl-in" value="${esc(S.settings.deadline || '')}"></label><p class="help">Termiņš katram darbam ir savs.</p>`, foot: `<button class="btn danger" data-act="clearDeadline">Noņemt termiņu</button><button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="saveDeadlineModal">Saglabāt</button>` }); },
  saveDeadlineModal() { const v = $('#dl-in').value; if (!v) return toast('Izvēlies datumu un laiku', 'err'); setDeadlineValue(v); closeModal(); save(); refresh(); },
  clearDeadline() { setDeadlineValue(''); closeModal(); save(); refresh(); },
  async installApp() { if (!deferredInstall) return go('instalet'); deferredInstall.prompt(); const r = await deferredInstall.userChoice.catch(() => null); track('install_prompt', { outcome: r?.outcome || 'unknown' }); deferredInstall = null; refresh(); },
  connClick() { if (!navigator.onLine) return toast('Nav interneta. Darbs turpinās — izmaiņas saglabājas šajā ierīcē un sinhronizēsies, kad savienojums atjaunosies.', 'info'); if (S.account && !tokenValid()) return reconnect(); if (S.account) return ACT.cloudSync(); go('iestatijumi'); },
});

/* ---------- Savienojuma josla ---------- */
function connState() {
  if (!navigator.onLine) return ['offline', 'Bezsaistē — saglabāts ierīcē'];
  if (!GOOGLE_ON || !S?.account) return ['online', S?.localMode || !GOOGLE_ON ? 'Tiešsaistē · dati šajā ierīcē' : 'Tiešsaistē'];
  return { busy: ['pending', 'Sinhronizē…'], auth: ['pending', 'Gaida Google apstiprinājumu'], error: ['unavailable', 'Sinhronizācijas kļūda'], offline: ['offline', 'Bezsaistē — saglabāts ierīcē'], ok: ['online', `Sinhronizēts${lastSync ? ' ' + new Date(lastSync).toLocaleTimeString('lv-LV', { hour: '2-digit', minute: '2-digit' }) : ''}`], off: ['pending', 'Savienojas…'] }[syncState] || ['pending', 'Savienojas…'];
}
function paintConn() {
  const [st, label] = connState();
  for (const el of document.querySelectorAll('.conn-head')) el.dataset.connection = st;
  for (const el of document.querySelectorAll('.conn-text')) { el.textContent = label; el.title = st === 'offline' ? 'Nav interneta — darbs turpinās, dati glabājas ierīcē' : st === 'pending' && syncState === 'auth' ? 'Pieskaries, lai apstiprinātu Google kontu un sinhronizētu' : 'Savienojums un sinhronizācija'; }
}
window.addEventListener('online', () => { paintConn(); toast('Internets atjaunots' + (S?.account ? ' — sinhronizē izmaiņas' : ''), 'ok'); });
window.addEventListener('offline', () => { paintConn(); toast('Nav interneta. Darbs turpinās — dati glabājas šajā ierīcē un sinhronizēsies vēlāk.', 'info'); });

/* ---------- Paziņojumi ---------- */
function notifStatus() {
  const d = deviceInfo(), apple = ['ios', 'ipad'].includes(d.os);
  if (!('Notification' in window)) return apple && !isStandalone()
    ? { k: 'install', t: 'iPhone/iPad paziņojumus atļauj tikai instalētai lietotnei. Vispirms instalē WriteVibe (sākuma ekrānā), atver to no ikonas un tad spied “Atļaut paziņojumus”.' }
    : { k: 'na', t: 'Šis pārlūks paziņojumus neatbalsta. Izmanto Chrome, Edge vai Safari (iPhone — instalētu lietotni).' };
  if (Notification.permission === 'granted') return { k: 'on', t: 'Paziņojumi ir atļauti.' };
  if (Notification.permission === 'denied') return { k: 'denied', t: apple ? 'Paziņojumi ir aizliegti. Atver iPhone Iestatījumi → Paziņojumi → WriteVibe un ieslēdz “Atļaut paziņojumus”.' : d.os === 'android' ? 'Paziņojumi ir aizliegti. Chrome: ⋮ → Iestatījumi → Vietnes iestatījumi → Paziņojumi → atļauj šai vietnei (vai pieskaries slēdzenei adreses joslā).' : 'Paziņojumi ir aizliegti. Adreses joslā spied slēdzenes / iestatījumu ikonu pa kreisi no adreses → Paziņojumi → Atļaut, tad pārlādē lapu.' };
  return { k: 'ask', t: 'Paziņojumi vēl nav atļauti.' };
}
function notifCardHTML() {
  const s = notifStatus();
  return `<div class="notif-box ${s.k}"><div class="row" style="justify-content:space-between"><b>${ico('alert', 'style="width:15px;height:15px"')} Paziņojumi</b><span class="chip ${s.k === 'on' ? 'ok' : s.k === 'ask' ? '' : 'warn'}">${s.k === 'on' ? 'atļauti' : s.k === 'ask' ? 'nav atļauti' : s.k === 'denied' ? 'aizliegti' : s.k === 'install' ? 'jāinstalē' : 'nav atbalsta'}</span></div>
    <p class="help" style="margin:6px 0 8px">${esc(s.t)}</p>
    <div class="row">${s.k === 'on' ? `<button class="btn sm" data-act="notifTest">${ico('alert')} Pārbaudīt paziņojumu</button>` : s.k === 'ask' ? `<button class="btn sm primary" data-act="notifPerm">${ico('check')} Atļaut paziņojumus</button>` : s.k === 'install' ? `<button class="btn sm primary" data-go="instalet">${ico('download')} Kā instalēt</button>` : ''}</div>
    <p class="help" style="margin-top:6px">Telefonā fonā vai ar bloķētu ekrānu taimeris var apstāties — signāls atskanēs, kad atvērsi lietotni.</p></div>`;
}
async function notify(msg) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg?.showNotification) return reg.showNotification('WriteVibe', { body: msg, icon: 'icons/icon-192.png', badge: 'icons/icon-mono-512.png', tag: 'writevibe', renotify: true });
    new Notification('WriteVibe', { body: msg, icon: 'icons/icon-192.png' });
  } catch (e) { try { new Notification('WriteVibe', { body: msg }); } catch (e2) { } }
}

/* ---------- Atjauninājumi ---------- */
let updateShown = '';
async function checkUpdate(manual) {
  if (!location.protocol.startsWith('http')) return manual && toast('Atjauninājumu pārbaude darbojas tikai tiešsaistes versijā', 'err');
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
    const v = (await r.json()).version;
    if (v && v !== APP_VERSION) { showUpdateBar(v); return true; }
    if (manual) toast(`Tev ir jaunākā versija (v${APP_VERSION})`, 'ok');
  } catch (e) { if (manual) toast('Neizdevās pārbaudīt atjauninājumus — vai ir internets?', 'err'); }
  return false;
}
function showUpdateBar(v) {
  if (updateShown === v) return; updateShown = v;
  $('#update-bar')?.remove();
  const el = document.createElement('div'); el.id = 'update-bar'; el.className = 'toast update'; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="t-ico">${ico('sparkle')}</span><div class="t-msg"><b>Jauna versija v${esc(v)}</b><small>Tev ir v${esc(APP_VERSION)}. Tavi dati saglabāsies.</small><div class="t-acts"><button class="btn sm primary" data-act="applyUpdate">${ico('refresh')} Atjaunināt</button><button class="btn sm ghost" data-act="dismissUpdate">Vēlāk</button></div></div><button class="t-x" data-act="dismissUpdate" aria-label="Aizvērt">${ico('x')}</button>`;
  const box = $('#toasts'); (box || document.body).prepend(el);
}
Object.assign(ACT_EXTRA, {
  async applyUpdate() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); persistGlobal(); } catch (e) { }
    const b = $('#update-bar button.primary'); if (b) { b.disabled = true; b.innerHTML = 'Atjaunina…'; }
    if (S.account && typeof tokenValid === 'function' && tokenValid()) { try { await Promise.race([syncNow(), new Promise(r => setTimeout(r, 4000))]); } catch (e) { } }
    try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) { await reg.update().catch(() => { }); reg.waiting?.postMessage('skipWaiting'); } } catch (e) { }
    try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) { }
    track('app_update'); sessionStorage.setItem('wv_updated', '1');
    location.reload();
  },
  dismissUpdate() { $('#update-bar')?.remove(); },
  checkUpdates() { checkUpdate(true); },
});
setTimeout(() => checkUpdate(), 8000);
setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
if (sessionStorage.getItem('wv_updated')) { sessionStorage.removeItem('wv_updated'); setTimeout(() => toast(`WriteVibe atjaunināts uz v${APP_VERSION} ✓`, 'ok'), 3300); }

/* ---------- Atļaujas (Iestatījumi) ---------- */
function permsCardHTML() {
  const n = notifStatus(), apple = ['ios', 'ipad'].includes(deviceInfo().os);
  const row = (id, icon, title, desc, state, btns) => `<div class="perm" id="perm-${id}"><span class="perm-ico">${ico(icon)}</span><div class="perm-b"><b>${title}</b><small>${desc}</small></div><span class="chip ${state[0]}" data-st>${state[1]}</span><div class="perm-a">${btns}</div></div>`;
  const ga = !!CFG.gaMeasurementId;
  return `<section class="card" id="perms" style="margin-bottom:16px"><div class="card-head"><h2>${ico('shield')} Atļaujas</h2><button class="btn sm ghost" data-act="permsRefresh">${ico('refresh')} Pārbaudīt</button></div>
    <p class="help" style="margin-bottom:10px">Šeit vari dot vai pārbaudīt atļaujas, kas vajadzīgas WriteVibe funkcijām. Ja kāda ir aizliegta, zem tās redzēsi, kur to ieslēgt.</p>
    <div class="perms">
      ${row('notif', 'alert', 'Paziņojumi', 'Brīdinājums, kad beidzas fokusa sesija — arī ja lietotne ir fonā.', n.k === 'on' ? ['ok', 'atļauts'] : n.k === 'ask' ? ['', 'nav atļauts'] : ['warn', n.k === 'install' ? 'jāinstalē' : n.k === 'denied' ? 'aizliegts' : 'nav atbalsta'],
        n.k === 'on' ? `<button class="btn sm" data-act="notifTest">Pārbaudīt</button>` : n.k === 'ask' ? `<button class="btn sm primary" data-act="notifPerm">Atļaut</button>` : n.k === 'install' ? `<button class="btn sm primary" data-go="instalet">Kā instalēt</button>` : '')}
      ${n.k === 'denied' || n.k === 'install' ? `<p class="perm-help">${esc(n.t)}</p>` : ''}
      ${row('sound', 'music', 'Skaņa', 'Signāls taimera beigās. ' + (apple ? 'iPhone: pārbaudi, vai nav ieslēgts klusais režīms (slēdzis sānā).' : 'Pārliecinies, ka ierīcei ir ieslēgta skaņa.'), S.settings.sound ? ['ok', 'ieslēgta'] : ['', 'izslēgta'],
        `<button class="btn sm ${S.settings.sound ? '' : 'primary'}" data-act="soundToggle">${S.settings.sound ? 'Izslēgt' : 'Ieslēgt'}</button><button class="btn sm" data-act="soundTest">Pārbaudīt</button>`)}
      ${row('storage', 'database', 'Pastāvīga krātuve', 'Pārlūks neizdzēsīs WriteVibe datus, ja ierīcē pietrūkst vietas.', ['', 'pārbauda…'], `<button class="btn sm" data-act="persistAsk">Atļaut</button>`)}
      ${row('popup', 'ext', 'Jaunas cilnes', 'Vajadzīgas CHEAKER, rīku un Google pieslēgšanās logiem.', ['', 'nav pārbaudīts'], `<button class="btn sm" data-act="popupTest">Pārbaudīt</button>`)}
      <p class="perm-help" id="popup-help" hidden>${apple ? 'iPhone: <b>Iestatījumi → Apps → Safari</b> → izslēdz <b>Bloķēt uznirstošos logus</b>. Chrome iPhone: <b>••• → Iestatījumi → Satura iestatījumi → Bloķēt uznirstošos logus</b> → izslēdz.' : 'Adreses joslas labajā malā spied bloķēto logu ikonu → <b>Vienmēr atļaut uznirstošos logus no šīs vietnes</b>. Vai: pārlūka iestatījumi → Vietnes iestatījumi → Uznirstošie logi → atļauj šai vietnei.'} Telefonā un instalētajā lietotnē CHEAKER atveras iegultā logā, tāpēc tur šī atļauja nav obligāta.</p>
      ${GOOGLE_ON ? row('google', 'link', 'Google konts un Drive', 'Sinhronizācija starp ierīcēm tavā Google Drive.', S.account ? (tokenValid() ? ['ok', 'pieslēgts'] : ['warn', 'jāapstiprina']) : ['', 'nav pieslēgts'],
        S.account ? (tokenValid() ? `<button class="btn sm" data-act="cloudSync">Sinhronizēt</button>` : `<button class="btn sm primary" data-act="cloudReconnect">Apstiprināt</button>`) : `<button class="btn sm primary" data-act="acctChip">Pieslēgties</button>`) : ''}
      ${ga ? row('stats', 'target', 'Lietošanas statistika', 'Anonīmi skaita, kuras sadaļas lieto (Google Analytics). Nav obligāta.', consent() === 'yes' ? ['ok', 'atļauta'] : ['', 'nav atļauta'],
        consent() === 'yes' ? `<button class="btn sm" data-act="consentNo">Atsaukt</button>` : `<button class="btn sm" data-act="consentYes">Atļaut</button>`) : ''}
    </div></section>`;
}
async function fillPerms() {
  const el = $('#perm-storage'); if (!el) return;
  const chip = el.querySelector('[data-st]'), btn = el.querySelector('button');
  try {
    if (!navigator.storage?.persisted) { chip.className = 'chip'; chip.textContent = 'nav atbalsta'; btn.hidden = true; return; }
    const p = await navigator.storage.persisted();
    chip.className = 'chip ' + (p ? 'ok' : ''); chip.textContent = p ? 'atļauta' : 'nav atļauta'; btn.hidden = p;
  } catch (e) { }
}
Object.assign(ACT_EXTRA, {
  permsRefresh() { refresh(); toast('Atļaujas pārbaudītas'); },
  soundToggle() { S.settings.sound = !S.settings.sound; save(); if (S.settings.sound) beep(true); refresh(); },
  async persistAsk() {
    try { const ok = await navigator.storage.persist(); toast(ok ? 'Pastāvīgā krātuve atļauta' : 'Pārlūks pagaidām neatļāva. Tas biežāk atļauj, ja lietotne ir instalēta vai bieži lietota.', ok ? 'ok' : 'err'); } catch (e) { toast('Neizdevās: ' + e.message, 'err'); }
    fillPerms();
  },
  popupTest() {
    const w = window.open('', '_blank', 'width=320,height=200');
    const el = $('#perm-popup'), chip = el?.querySelector('[data-st]');
    if (w) { try { w.document.write('<title>WriteVibe</title><p style="font:16px system-ui;padding:20px">✓ Jaunas cilnes ir atļautas. Šo logu var aizvērt.</p>'); setTimeout(() => { try { w.close(); } catch (e) { } }, 1500); } catch (e) { }
      if (chip) { chip.className = 'chip ok'; chip.textContent = 'atļauts'; } $('#popup-help').hidden = true; toast('Jaunas cilnes ir atļautas', 'ok'); }
    else { if (chip) { chip.className = 'chip warn'; chip.textContent = 'bloķēts'; } $('#popup-help').hidden = false; toast('Pārlūks bloķē jaunas cilnes — zemāk redzi, kā atļaut', 'err'); }
  },
});

/* ---------- Word sānu panelis: soli pa solim (vednis) ---------- */
const wz = () => (S.ui = S.ui || {}, S.ui.wordWiz = S.ui.wordWiz || { plat: '', ver: '', lang: 'en', step: 0, path: '', net: '' });
const WZ_DL = '<a class="btn primary" href="writevibe-word.xml" download="writevibe-word.xml">⬇ Lejupielādēt writevibe-word.xml</a>';
const wzCopy = v => `<div class="wz-copy"><code>${esc(v)}</code><button class="btn sm" data-act="copyPlain" data-text="${esc(v)}">Kopēt</button></div>`;
const WZ_WHERE = { pc: ['🖥', 'Datorā'], word: ['📝', 'Word'], web: ['🌐', 'Pārlūkā'], ipad: ['📱', 'iPad'] };
// Word izvēlņu nosaukumi: galvenais — izvēlētajā valodā, iekavās — otrā
function wt(en, lv) { return wz().lang === 'lv' ? `<b>${lv}</b> <span class="muted">(${en})</span>` : `<b>${en}</b> <span class="muted">(${lv})</span>`; }
function wzSteps() {
  const w = wz(), newUI = w.ver === '365';
  const addinsMenu = newUI ? `${wt('Home', 'Sākums')} → ${wt('Add-ins', 'Pievienojumprogrammas')} (lentes labajā malā)` : `${wt('Insert', 'Ievietot')} → grupā ${wt('Add-ins', 'Pievienojumprogrammas')} poga ${wt('My Add-ins', 'Manas pievienojumprogrammas')} <span class="muted">(ja tās nav — ${wt('Get Add-ins', 'Iegūt pievienojumprogrammas')})</span>`;
  if (w.plat === 'win') return [
    { where: 'pc', title: 'Lejupielādē failu', body: `<p>${WZ_DL}</p><p class="small muted">Fails saglabāsies mapē <b>Downloads</b> (Lejupielādes).</p>` },
    { where: 'pc', title: 'Izveido mapi un ieliec tajā failu', body: `<ol><li>Atver <b>File Explorer</b> (mapes ikona uzdevumjoslā vai <b>Win + E</b>).</li><li>Kreisajā pusē uzspied <b>Documents</b>.</li><li>Tukšā vietā labais klikšķis → <b>New → Folder</b>, nosaukums <b>WriteVibe</b>.</li><li>Atver mapi <b>Downloads</b> un ievelc <b>writevibe-word.xml</b> jaunajā mapē <b>WriteVibe</b>.</li></ol>` },
    { where: 'pc', title: 'Nokopē mapes ceļu', body: `<ol><li>Atver mapi <b>WriteVibe</b>.</li><li>Uzklikšķini <b>adreses joslas tukšajā daļā</b> (augšā, pa labi no “Documents › WriteVibe”) — parādīsies pilns ceļš, piem., <code>C:\\Users\\vārds\\Documents\\WriteVibe</code> vai <code>\\\\serveris\\...\\WriteVibe</code>.</li><li>Nokopē to (<b>Ctrl + C</b>) un ielīmē šeit:</li></ol><input id="wz-path" placeholder="Ielīmē mapes ceļu" value="${esc(w.path)}">`, check: 'path' },
    ...(/^\\\\/.test(w.path) ? [] : [{ where: 'pc', title: 'Atļauj mapi Word (koplietošana)', body: `<p class="small">Tava mape ir datora diskā (<code>${esc(w.path || 'C:\\…')}</code>). Word to redz tikai kā tīkla mapi, tāpēc mapei jāieslēdz koplietošana.</p><ol><li>Labais klikšķis uz mapes <b>WriteVibe</b> → <b>Properties</b>.</li><li>Augšā cilne <b>Sharing</b> → poga <b>Share…</b> → <b>Share</b> → <b>Done</b>.</li><li>Cilnē <b>Sharing</b> redzams <b>Network Path</b>, piem., <code>\\\\DATORS\\WriteVibe</code>. Nokopē un ielīmē šeit:</li></ol><input id="wz-net" placeholder="\\\\DATORS\\WriteVibe" value="${esc(w.net)}"><p class="small muted" style="margin-top:8px">Nav cilnes <b>Sharing</b> vai poga ir pelēka? Darba datoros to mēdz aizliegt — <button class="btn sm" data-act="wzPlat" data-v="web">izmanto Word tīmeklī</button>.</p>`, check: 'net' }]),
    { where: 'word', title: 'Atver Word iestatījumus', body: `<ol><li>Atver Word (jebkuru dokumentu, arī tukšu).</li><li>Augšā kreisajā stūrī ${wt('File', 'Fails')}.</li><li>Kreisajā joslā pašā apakšā ${wt('Options', 'Opcijas')} <span class="muted">(ja nav redzams — ${wt('More…', 'Vairāk…')} → ${wt('Options', 'Opcijas')})</span>.</li></ol><p class="small muted">Atveras logs <b>Word Options</b> <span class="muted">(Word opcijas)</span>.</p>` },
    { where: 'word', title: 'Logs “Word Options”', body: `<ol><li>Kreisajā sarakstā pašā apakšā ${wt('Trust Center', 'Drošības kontroles centrs')}.</li><li>Labajā pusē ir divas sadaļas. Otrajā, ar virsrakstu <b>Microsoft Word Trust Center</b>, pa labi no teksta “The Trust Center contains security and privacy settings…” ir pelēka poga ${wt('Trust Center Settings…', 'Drošības kontroles centra iestatījumi…')} — spied to.</li></ol><p class="small muted">Atveras otrs logs <b>Trust Center</b> <span class="muted">(Drošības kontroles centrs)</span> — tā kreisajā sarakstā būs <b>Trusted Add-in Catalogs</b>.</p>` },
    { where: 'word', title: 'Logs “Trust Center”', body: `<p class="small">Tavs ceļš:</p>${wzCopy(wzCatalog())}<ol><li>Kreisajā sarakstā ${wt('Trusted Add-in Catalogs', 'Uzticamie pievienojumprogrammu katalogi')} (parasti otrais no augšas).</li><li>Labajā pusē laukā ${wt('Catalog Url', 'Kataloga URL')} ielīmē ceļu (<b>Ctrl + V</b>).</li><li>Blakus laukam spied ${wt('Add catalog', 'Pievienot katalogu')} — ceļš parādās sarakstā zem lauka.</li><li>Sarakstā pie ceļa atzīmē ${wt('Show in Menu', 'Rādīt izvēlnē')}.</li><li>${wt('OK', 'Labi')} (Trust Center logs) → ${wt('OK', 'Labi')} (Word Options logs).</li></ol><p class="small muted">Paziņojums <b>“Sorry, we don't allow duplicate entries”</b> nozīmē, ka ceļš jau ir sarakstā — viss kārtībā, spied OK un turpini.</p><p class="small muted">Lauks pelēks vai nevar atzīmēt? Datoru pārvalda IT — <button class="btn sm" data-act="wzPlat" data-v="web">izmanto Word pārlūkā</button></p>` },
    { where: 'word', title: 'Restartē Word', body: `<p>Aizver <b>visus</b> Word logus un atver Word no jauna. Bez tā WriteVibe neparādīsies.</p>` },
    { where: 'word', title: 'Pievieno WriteVibe', body: `<ol><li>${addinsMenu}.</li><li>${newUI ? `Logā apakšā ${wt('More Add-ins', 'Vairāk pievienojumprogrammu')} vai ${wt('Advanced', 'Papildu')}.` : 'Atveras logs “Office Add-ins”.'}</li><li>Augšā cilne ${wt('SHARED FOLDER', 'KOPLIETOTĀ MAPE')} → <b>WriteVibe</b> → ${wt('Add', 'Pievienot')}.</li></ol><p class="small muted">Cilnē SHARED FOLDER tukšs? Pārbaudi, vai fails ir mapē un ceļš katalogā ir tieši tāds pats, un restartē Word vēlreiz.</p>` },
    wzDone(),
  ];
  if (w.plat === 'web') return [
    { where: 'pc', title: 'Lejupielādē failu', body: `<p>${WZ_DL}</p><p class="small muted">Fails saglabāsies mapē <b>Downloads</b>.</p>` },
    { where: 'web', title: 'Atver Word pārlūkā', body: `<ol><li>Atver <a href="https://www.office.com/launch/word" target="_blank" rel="noopener"><b>office.com → Word</b></a> un pieslēdzies ar Microsoft kontu (der arī bezmaksas, piem., Outlook/Hotmail).</li><li>Atver savu darbu (no OneDrive) vai jaunu tukšu dokumentu.</li></ol>` },
    { where: 'web', title: 'Atver pievienojumprogrammas', body: `<ol><li>${wt('Home', 'Sākums')} → lentes labajā malā ${wt('Add-ins', 'Pievienojumprogrammas')}.</li><li>Logā apakšā ${wt('More Add-ins', 'Vairāk pievienojumprogrammu')} vai ${wt('Advanced', 'Papildu')}.</li></ol><p class="small muted">Nav pogas? Mēģini ${wt('Insert', 'Ievietot')} → ${wt('Add-ins', 'Pievienojumprogrammas')}.</p>` },
    { where: 'web', title: 'Augšupielādē failu', body: `<ol><li>Cilne ${wt('MY ADD-INS', 'MANAS PIEVIENOJUMPROGRAMMAS')}.</li><li>Augšā pa labi ${wt('Upload My Add-in', 'Augšupielādēt manu pievienojumprogrammu')} <span class="muted">(dažreiz zem ${wt('Manage my add-ins ▾', 'Pārvaldīt ▾')})</span>.</li><li>${wt('Browse…', 'Pārlūkot…')} → mape <b>Downloads</b> → <b>writevibe-word.xml</b> → ${wt('Upload', 'Augšupielādēt')}.</li></ol>` },
    wzDone(),
  ];
  if (w.plat === 'mac') return [
    { where: 'pc', title: 'Lejupielādē failu', body: `<p>${WZ_DL}</p><p class="small muted">Fails saglabāsies mapē <b>Downloads</b>.</p>` },
    { where: 'pc', title: 'Atver Word mapi', body: `<ol><li>Atver <b>Finder</b>.</li><li>Augšējā izvēlnē <b>Go → Go to Folder…</b> (vai <b>Cmd + Shift + G</b>).</li><li>Ielīmē šo ceļu un spied Enter:</li></ol>${wzCopy('~/Library/Containers/com.microsoft.Word/Data/Documents/')}` },
    { where: 'pc', title: 'Ieliec failu mapē wef', body: `<ol><li>Ja mapes <b>wef</b> nav: labais klikšķis → <b>New Folder</b> → nosaukums <b>wef</b>.</li><li>Atver <b>wef</b> un ievelc tajā <b>writevibe-word.xml</b> no Downloads.</li></ol>` },
    { where: 'word', title: 'Restartē Word', body: `<p>Word: <b>Cmd + Q</b> (pilnībā aizver) un atver no jauna.</p>` },
    { where: 'word', title: 'Pievieno WriteVibe', body: `<p>${addinsMenu} → <b>WriteVibe</b>.</p>` },
    wzDone(),
  ];
  if (w.plat === 'ipad') return [
    { where: 'pc', title: 'Lejupielādē failu datorā', body: `<p>${WZ_DL}</p><p class="small muted">iPad vajag Microsoft 365 abonementu.</p>` },
    { where: 'pc', title: 'Pieslēdz iPad datoram', body: `<ol><li>Savieno iPad ar vadu un iPad apstiprini <b>Uzticēties</b>.</li><li><b>Mac:</b> Finder → kreisajā pusē tavs iPad → cilne <b>Files</b>.<br><b>Windows:</b> iTunes → iPad ikona → <b>File Sharing</b>.</li><li>Sarakstā <b>Word</b> → ievelc tajā <b>writevibe-word.xml</b>.</li></ol>` },
    { where: 'ipad', title: 'Restartē Word iPad', body: `<p>Aizver Word (pavelc uz augšu lietotņu pārslēgā) un atver no jauna.</p>` },
    { where: 'ipad', title: 'Pievieno WriteVibe', body: `<p>${wt('Home', 'Sākums')} → ${wt('Add-ins', 'Pievienojumprogrammas')} → <b>WriteVibe</b>.</p>` },
    wzDone(),
  ];
  return [];
}
const wzCatalog = () => { const w = wz(); return (/^\\\\/.test(w.path) ? w.path : w.net || '').replace(/[\\/]+$/, ''); };
const wzDone = () => ({ where: 'word', title: 'Gatavs', body: `<p>Cilnē ${wt('Home', 'Sākums')} lentes labajā malā parādās poga <b>WriteVibe</b> — uzspied to, un sānu panelis atveras. Pieslēdzies ar to pašu Google kontu, ar kuru strādā šeit.</p><p class="hint">Rāda veco versiju vai 404? <b>File → Options → Trust Center → Trust Center Settings → Trusted Add-in Catalogs</b> → atzīmē <b>Next time Office starts, clear all previously-started web add-ins cache</b> un restartē Word.</p>` });
function wordGuideHTML() {
  const w = wz(), steps = wzSteps();
  const head = `<div class="card-head"><h2>${ico('file')} Word sānu panelis</h2>${w.plat ? `<button class="btn sm ghost" data-act="wzReset">Sākt no jauna</button>` : ''}</div>`;
  if (!w.plat) {
    const d = deviceInfo(), sug = d.os === 'ipad' ? 'ipad' : d.os === 'mac' ? 'mac' : d.os === 'windows' ? 'win' : 'web';
    return `<section class="card" id="word-guide" style="margin-top:16px">${head}
      <p class="small">WriteVibe atveras Word labajā pusē un strādā ar atvērto dokumentu. iPhone un Android Word sānu paneļus neatbalsta.</p>
      <h3 class="wz-q">1. Kur tu lieto Word?</h3>
      <div class="wz-opts">${[['win', '🖥 Word Windows datorā'], ['mac', '🍎 Word Mac datorā'], ['web', '🌐 Word pārlūkā (office.com)'], ['ipad', '📱 Word iPad']].map(([v, l]) => `<button class="btn ${v === sug ? 'primary' : ''}" data-act="wzPlat" data-v="${v}">${l}</button>`).join('')}</div>
      <details class="wz-help"><summary>Kā to uzzināt?</summary><ul class="small"><li>Ja Word atver no ikonas datorā — tā ir datora versija (Windows vai Mac).</li><li>Ja Word ir pārlūka cilnē un adresē ir <b>office.com</b>, <b>word.cloud.microsoft</b> vai <b>sharepoint.com</b> — tā ir pārlūka versija.</li><li>Darba datorā, kur nav atļauts neko iestatīt, vienkāršāk ir pārlūka versija.</li></ul></details></section>`;
  }
  if (w.plat === 'win' && !w.ver) return `<section class="card" id="word-guide" style="margin-top:16px">${head}
      <h3 class="wz-q">2. Paskaties Word</h3>
      <p class="small">Atver Word, augšā cilni <b>Home</b> <span class="muted">(Sākums)</span> un apskati lentes <b>pašu labo malu</b>. Vai tur ir šāda poga?</p>
      <div class="wz-mock"><span class="wz-mock-btn"><i></i><i></i><i></i><i></i></span><b>Add-ins</b><span class="muted small">(Pievienojumprogrammas)</span></div>
      <div class="wz-opts"><button class="btn" data-act="wzVer" data-v="365">Jā, ir</button><button class="btn" data-act="wzVer" data-v="2019">Nē, nav</button></div>
      <details class="wz-help"><summary>Neesi drošs? Pārbaudi pēc versijas</summary>
        <ol class="small wz-ol"><li>Word: <b>File</b> <span class="muted">(Fails)</span> → kreisajā pusē apakšā <b>Account</b> <span class="muted">(Konts)</span>.</li><li>Nokopē vai ieraksti, kas rakstīts zem <b>Product Information</b> — piem., <i>Microsoft Office LTSC Professional Plus 2021</i>:</li></ol>
        <div class="row nowrap"><input id="wz-prod" placeholder="Ieraksti, kas tur rakstīts"><button class="btn primary" data-act="wzProd">Noteikt</button></div></details>
      <h3 class="wz-q" style="margin-top:14px">Kādā valodā ir Word izvēlnes?</h3>
      <div class="wz-opts">${[['en', 'English'], ['lv', 'Latviešu']].map(([v, l]) => `<button class="btn sm ${w.lang === v ? 'primary' : ''}" data-act="wzLang" data-v="${v}">${l}</button>`).join('')}</div></section>`;
  const k = Math.min(w.step, steps.length - 1), s = steps[k], wh = WZ_WHERE[s.where];
  return `<section class="card" id="word-guide" style="margin-top:16px">${head}
    <div class="wz-top"><span class="wz-where ${s.where}">${wh[0]} ${wh[1]}</span><span class="small muted">Solis ${k + 1} no ${steps.length}</span>${w.plat !== 'win' ? '' : `<span class="wz-lang">${[['en', 'EN'], ['lv', 'LV']].map(([v, l]) => `<button class="btn sm ${w.lang === v ? 'primary' : 'ghost'}" data-act="wzLang" data-v="${v}">${l}</button>`).join('')}</span>`}</div>
    <div class="wz-bar"><i style="width:${Math.round((k + 1) / steps.length * 100)}%"></i></div>
    <h3 class="wz-title">${esc(s.title)}</h3><div class="wz-body">${s.body}</div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="wzBack">${k ? 'Atpakaļ' : 'Mainīt izvēli'}</button>${k < steps.length - 1 ? `<button class="btn primary" data-act="wzNext" style="margin-left:auto">Nākamais solis →</button>` : `<span class="chip ok" style="margin-left:auto">${ico('check')} Gatavs</span>`}</div>
  </section>`;
}
Object.assign(ACT_EXTRA, {
  wzPlat(el) { const w = wz(); w.plat = el.dataset.v; w.ver = el.dataset.v === 'win' ? '' : 'x'; w.step = 0; save(); refresh(); setTimeout(() => focusBlock('#word-guide'), 60); track('word_wizard', { plat: w.plat }); },
  wzVer(el) { const w = wz(); w.ver = el.dataset.v; w.step = 0; save(); refresh(); },
  wzProd() {
    const v = ($('#wz-prod')?.value || '').toLowerCase();
    if (!v.trim()) return toast('Ieraksti, kas rakstīts zem Product Information', 'err');
    let ver = /365|microsoft 365 apps|subscription|abonement/.test(v) ? '365' : /2013|2010|2007|2003/.test(v) ? 'old' : /2016|2019|2021|2024|ltsc|professional|home|student|standard|plus/.test(v) ? '2019' : '';
    if (!ver) return toast('Neatpazinu versiju — atbildi uz jautājumu par pogu Add-ins', 'err');
    if (ver === 'old') { toast('Šai Word versijai sānu paneļi nestrādā — izmanto Word pārlūkā', 'err'); return ACT.wzPlat({ dataset: { v: 'web' } }); }
    toast(ver === '365' ? 'Microsoft 365' : 'Office 2016–2024 (klasiskā izvēlne)', 'ok'); ACT.wzVer({ dataset: { v: ver } });
  },
  wzLang(el) { wz().lang = el.dataset.v; save(); refresh(); },
  wzReset() { S.ui.wordWiz = { lang: wz().lang, plat: '', ver: '', step: 0, path: '', net: '' }; save(); refresh(); },
  wzBack() { const w = wz(); if (w.step > 0) w.step--; else if (w.plat === 'win' && w.ver) w.ver = ''; else w.plat = ''; save(); refresh(); },
  wzNext() {
    const w = wz(), s = wzSteps()[w.step];
    if (s?.check === 'path') {
      const v = ($('#wz-path')?.value || '').trim().replace(/^"|"$/g, '');
      if (!/^(\\\\[^\\]+\\|[A-Za-z]:\\)/.test(v)) return toast('Ielīmē pilnu ceļu, kas sākas ar C:\\ vai \\\\ (uzklikšķini adreses joslas tukšajā daļā, lai to redzētu)', 'err');
      w.path = v;
    }
    if (s?.check === 'net') {
      const v = ($('#wz-net')?.value || '').trim().replace(/^"|"$/g, '');
      if (!/^\\\\[^\\]+\\/.test(v)) return toast('Tīkla ceļam jāsākas ar \\\\ — to redz cilnē Sharing pie “Network Path”', 'err');
      w.net = v;
    }
    w.step++; save(); refresh(); setTimeout(() => $('#word-guide')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 40);
  },
});
