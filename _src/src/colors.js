/* =========================================================
   KRĀSAS: pilna tēmas pielāgošana (gaišajam un tumšajam režīmam)
   ========================================================= */
const COLOR_KEYS = [
  ['accent', 'Akcents', 'Pogas, aktīvā izvēlne, progresa joslas'],
  ['bg', 'Fons', 'Lapas pamatfons'],
  ['surface', 'Kartītes', 'Kartīšu, logu un ievadlauku fons'],
  ['sidebar', 'Sānu josla', 'Navigācijas joslas fons'],
  ['text', 'Teksts', 'Galvenā teksta krāsa'],
  ['muted', 'Sekundārais teksts', 'Paskaidrojumi, etiķetes'],
  ['border', 'Apmales', 'Kartīšu un lauku malas'],
  ['amber', 'Brīdinājums', 'Brīdinājumi, ideju piezīmes, sērija'],
  ['red', 'Kļūda', 'Kļūdas, dzēšana, nokavēts'],
  ['green', 'Veiksme', 'Izpildīts, saglabāts'],
  ['blue', 'Informācija', 'Norādes un padomi'],
];
const DEFAULT_COLORS = {
  light: { accent: '#0f766e', bg: '#f5f4ef', surface: '#ffffff', sidebar: '#ffffff', text: '#1b1d22', muted: '#686c75', border: '#e2dfd6', amber: '#b45309', red: '#b91c1c', green: '#15803d', blue: '#1d4ed8' },
  dark: { accent: '#2dd4bf', bg: '#0d1015', surface: '#151920', sidebar: '#151920', text: '#e6e8ec', muted: '#98a0ac', border: '#262c36', amber: '#fbbf24', red: '#f87171', green: '#4ade80', blue: '#93b4ff' },
};
const COLOR_PRESETS = [
  ['Tirkīzs', {}, {}],
  ['Indigo', { accent: '#4f46e5', bg: '#f5f5fa' }, { accent: '#818cf8', bg: '#0d0f18', surface: '#151827', sidebar: '#151827', border: '#262a40' }],
  ['Okeāns', { accent: '#0369a1', bg: '#f2f6f9' }, { accent: '#38bdf8', bg: '#0a1119', surface: '#111b26', sidebar: '#111b26', border: '#1f2e3d' }],
  ['Mežs', { accent: '#166534', bg: '#f3f5ef' }, { accent: '#4ade80', bg: '#0b120d', surface: '#121c15', sidebar: '#121c15', border: '#22342a' }],
  ['Plūme', { accent: '#7e22ce', bg: '#f7f4fa' }, { accent: '#c084fc', bg: '#110c17', surface: '#1a1322', sidebar: '#1a1322', border: '#2e2440' }],
  ['Saulriets', { accent: '#c2410c', bg: '#faf6f0' }, { accent: '#fb923c', bg: '#140e0a', surface: '#1e1611', sidebar: '#1e1611', border: '#38291e' }],
  ['Rozā', { accent: '#be185d', bg: '#faf4f6' }, { accent: '#f472b6', bg: '#150b10', surface: '#1f1218', sidebar: '#1f1218', border: '#3a2230' }],
  ['Grafīts', { accent: '#334155', bg: '#f4f5f7', sidebar: '#eef0f3' }, { accent: '#cbd5e1', bg: '#0b0c0e', surface: '#141518', sidebar: '#101114', border: '#26282d' }],
  ['Kontrasts', { accent: '#0b57d0', bg: '#ffffff', text: '#000000', muted: '#3c4043', border: '#9aa0a6' }, { accent: '#ffd400', bg: '#000000', surface: '#0d0d0d', sidebar: '#000000', text: '#ffffff', muted: '#d0d0d0', border: '#5f6368' }],
];

/* --- Krāsu palīgfunkcijas --- */
const hexOk = h => /^#[0-9a-f]{6}$/i.test(h || '');
const toRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = toRgb(a), B = toRgb(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
const lum = h => { const c = toRgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

function effColors(mode) { return { ...DEFAULT_COLORS[mode], ...((S.settings.colors || {})[mode] || {}) }; }
function hasCustom(mode) { return Object.keys((S.settings.colors || {})[mode] || {}).length > 0; }
function themeVars(mode) {
  const c = effColors(mode), dark = mode === 'dark';
  const onAcc = contrast(c.accent, '#ffffff') >= contrast(c.accent, '#0b0b0b') ? '#ffffff' : '#0b0b0b';
  const soft = k => mix(c[k], c.surface, dark ? .8 : .86);
  return {
    '--bg': c.bg, '--surface': c.surface, '--surface-2': mix(c.surface, c.text, dark ? .05 : .035), '--surface-3': mix(c.surface, c.text, dark ? .1 : .075),
    '--sidebar-bg': c.sidebar, '--text': c.text, '--muted': c.muted, '--border': c.border, '--border-strong': mix(c.border, c.text, .14),
    '--accent': c.accent, '--accent-2': dark ? mix(c.accent, '#ffffff', .25) : mix(c.accent, '#000000', .18), '--accent-soft': soft('accent'), '--on-accent': onAcc,
    '--amber': c.amber, '--amber-soft': soft('amber'), '--red': c.red, '--red-soft': soft('red'), '--green': c.green, '--green-soft': soft('green'), '--blue': c.blue, '--blue-soft': soft('blue'),
  };
}
function buildColorCSS() {
  let css = '';
  ['light', 'dark'].forEach(m => { if (hasCustom(m)) css += `:root[data-theme="${m}"]{${Object.entries(themeVars(m)).map(([k, v]) => `${k}:${v}`).join(';')}}`; });
  const r = +S.settings.radius || 14;
  if (r !== 14) css += `:root{--radius:${r}px;--radius-sm:${Math.round(r * .64)}px}`;
  return css;
}
function applyColors() {
  let el = document.getElementById('custom-theme');
  if (!el) { el = document.createElement('style'); el.id = 'custom-theme'; document.head.appendChild(el); }
  el.textContent = S.settings.colorCSS = buildColorCSS();
  const mode = document.documentElement.dataset.theme || 'light';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = mode === 'dark' ? effColors('dark').surface : effColors('light').accent;
}
const saveColors = debounce(() => save(), 250);

/* --- Iestatījumu kartīte --- */
function colorCardHTML() {
  const mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', c = effColors(mode), ov = (S.settings.colors || {})[mode] || {};
  const cr = contrast(c.text, c.bg), cs = contrast(c.text, c.surface), ca = contrast(c.accent, themeVars(mode)['--on-accent']), cm = contrast(c.muted, c.surface);
  const chip = (v, min) => `<span class="chip ${v >= min ? 'ok' : v >= 3 ? 'warn' : 'err'}">${v.toFixed(1)}:1</span>`;
  return `<section class="card" style="grid-column:1/-1" id="color-card">
    <div class="card-head"><h2>${ico('sparkle')} Krāsas un izskats</h2>
      <div class="seg">${[['light', 'Gaišais režīms'], ['dark', 'Tumšais režīms']].map(([k, l]) => `<button class="${mode === k ? 'on' : ''}" data-act="colorMode" data-k="${k}">${l}</button>`).join('')}</div></div>
    <p class="help" style="margin-bottom:12px">Rediģē <b>${mode === 'dark' ? 'tumšā' : 'gaišā'}</b> režīma krāsas. Izmaiņas redzamas uzreiz. Uzspied uz krāsas kvadrātiņa, lai atvērtu pilna spektra krāsu logu (tajā ir arī pipete un HEX/RGB/HSL ievade), vai ieraksti HEX kodu.</p>
    <div class="small muted" style="font-weight:600;margin-bottom:8px">GATAVAS TĒMAS</div>
    <div class="row" style="margin-bottom:16px">${COLOR_PRESETS.map(([n, l, d], i) => { const pc = { ...DEFAULT_COLORS[mode], ...(mode === 'dark' ? d : l) }; return `<button class="preset" data-act="colorPreset" data-i="${i}" title="Lietot tēmu “${n}” abiem režīmiem"><span class="sw" style="background:linear-gradient(135deg,${pc.bg} 0 50%,${pc.accent} 50% 100%);border-color:${pc.border}"></span>${n}</button>`; }).join('')}</div>
    <div class="color-grid">${COLOR_KEYS.map(([k, l, h]) => `<div class="color-row ${ov[k] ? 'changed' : ''}">
      <input type="color" value="${c[k]}" data-color="${k}" aria-label="${l}" title="Atvērt krāsu logu">
      <div class="cr-body"><div class="cr-title">${l}${ov[k] ? ' <span class="chip acc">mainīts</span>' : ''}</div><div class="help">${h}</div></div>
      <input class="cr-hex" value="${c[k]}" data-hex="${k}" maxlength="7" spellcheck="false" aria-label="${l} HEX">
      <button class="btn sm ghost icon" data-act="colorReset" data-k="${k}" title="Atjaunot noklusējumu" ${ov[k] ? '' : 'disabled'}>${ico('refresh')}</button></div>`).join('')}</div>
    <hr class="sep">
    <div class="grid cols-2">
      <div class="stack" style="gap:8px">
        <div class="small muted" style="font-weight:600">KONTRASTA PĀRBAUDE (WCAG)</div>
        <div class="row small">${chip(cr, 4.5)} Teksts uz fona</div>
        <div class="row small">${chip(cs, 4.5)} Teksts uz kartītēm</div>
        <div class="row small">${chip(cm, 4.5)} Sekundārais teksts uz kartītēm</div>
        <div class="row small">${chip(ca, 4.5)} Teksts uz akcenta pogām <span class="muted">(automātiski balts vai melns)</span></div>
        <p class="help">4,5:1 vai vairāk — labi salasāms. Zem 3:1 — grūti salasāms.</p>
      </div>
      <div class="stack" style="gap:10px">
        <div class="small muted" style="font-weight:600">PRIEKŠSKATĪJUMS</div>
        <div class="row"><button class="btn primary sm">Galvenā poga</button><button class="btn sm">Poga</button><span class="chip ok">Izpildīts</span><span class="chip warn">Brīdinājums</span><span class="chip err">Kļūda</span><span class="chip info">Info</span></div>
        <div class="progress"><i style="width:62%"></i></div>
        <label class="row"><span style="min-width:120px" class="small">Stūru noapaļojums</span><input type="range" min="0" max="24" value="${S.settings.radius ?? 14}" data-radius style="flex:1;max-width:220px"><b class="small" id="radius-val">${S.settings.radius ?? 14}px</b></label>
      </div>
    </div>
    <hr class="sep">
    <div class="row"><button class="btn sm" data-act="colorResetMode">${ico('refresh')} Atjaunot ${mode === 'dark' ? 'tumšā' : 'gaišā'} režīma krāsas</button><button class="btn sm danger" data-act="colorResetAll">Atjaunot visu</button>
      <button class="btn sm" data-act="colorExport">${ico('copy')} Kopēt tēmu</button><button class="btn sm" data-act="colorImport">${ico('upload')} Ielīmēt tēmu</button></div>
  </section>`;
}
function setColor(k, v) {
  const mode = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  S.settings.colors = S.settings.colors || { light: {}, dark: {} }; S.settings.colors[mode] = S.settings.colors[mode] || {};
  if (v.toLowerCase() === DEFAULT_COLORS[mode][k]) delete S.settings.colors[mode][k]; else S.settings.colors[mode][k] = v.toLowerCase();
  applyColors(); saveColors();
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.color) { setColor(t.dataset.color, t.value); const h = $(`[data-hex="${t.dataset.color}"]`); if (h) h.value = t.value; t.closest('.color-row')?.classList.add('changed'); }
  else if (t.dataset.hex !== undefined && t.dataset.hex) { let v = t.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (/^#[0-9a-f]{3}$/i.test(v)) v = '#' + [...v.slice(1)].map(x => x + x).join(''); if (hexOk(v)) { setColor(t.dataset.hex, v); const c = $(`[data-color="${t.dataset.hex}"]`); if (c) c.value = v.toLowerCase(); } }
  else if (t.dataset.radius !== undefined) { S.settings.radius = +t.value; $('#radius-val').textContent = t.value + 'px'; applyColors(); saveColors(); }
});
document.addEventListener('change', e => { if (e.target.dataset.color || e.target.dataset.hex) { const card = $('#color-card'); if (card && !card.contains(document.activeElement) || e.target.dataset.color) redrawColorCard(); } });
function redrawColorCard() { const card = $('#color-card'); if (!card) return; const y = window.scrollY; card.outerHTML = colorCardHTML(); window.scrollTo(0, y); }
Object.assign(ACT_EXTRA, {
  colorMode(el) { S.settings.theme = el.dataset.k; applyTheme(); save(); redrawColorCard(); },
  colorPreset(el) { const [n, l, d] = COLOR_PRESETS[+el.dataset.i]; S.settings.colors = { light: { ...l }, dark: { ...d } }; applyColors(); save(); redrawColorCard(); track('theme_preset', { name: n }); toast(`Tēma “${n}” lietota abiem režīmiem`); },
  colorReset(el) { setColor(el.dataset.k, DEFAULT_COLORS[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'][el.dataset.k]); redrawColorCard(); },
  colorResetMode() { const m = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; S.settings.colors = { ...(S.settings.colors || {}), [m]: {} }; applyColors(); save(); redrawColorCard(); },
  async colorResetAll() { if (!(await askOK('Atjaunot visas krāsas un noapaļojumu uz noklusējumu?'))) return; S.settings.colors = { light: {}, dark: {} }; S.settings.radius = 14; applyColors(); save(); redrawColorCard(); },
  colorExport() { copyText(JSON.stringify({ terminalisTheme: 1, colors: S.settings.colors || {}, radius: S.settings.radius ?? 14 })); },
  async colorImport() {
    const v = await askText('Ielīmē tēmas kodu (no “Kopēt tēmu”):'); if (!v) return;
    try { const d = JSON.parse(v); if (!d.terminalisTheme) throw 0; const clean = m => Object.fromEntries(Object.entries((d.colors || {})[m] || {}).filter(([k, c]) => DEFAULT_COLORS.light[k] && hexOk(c)));
      S.settings.colors = { light: clean('light'), dark: clean('dark') }; S.settings.radius = Math.max(0, Math.min(24, +d.radius || 14)); applyColors(); save(); redrawColorCard(); toast('Tēma ielādēta'); }
    catch (e) { toast('Tas nav derīgs tēmas kods', 'err'); }
  },
});
