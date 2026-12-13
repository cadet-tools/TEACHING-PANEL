/* =========================================================
   AI PALĪGS: lietotāja paša AI (Gemini / OpenAI / Claude /
   saderīgs). Atslēga glabājas TIKAI šajā ierīcē (netiek
   sinhronizēta). AI palīdz analizēt un rakstīt — autors pats lemj.
   ========================================================= */
const AI_KEY_STORE = 'terminalis_ai_key';
const AI_PROVIDERS = {
  gemini: { name: 'Google Gemini', keyUrl: 'https://aistudio.google.com/apikey', note: 'Ieteicams: bezmaksas atslēgu izveido ar to pašu Google kontu Google AI Studio (bezmaksas līmenim ir lietošanas limiti).', pref: /flash/i },
  openai: { name: 'OpenAI (ChatGPT)', keyUrl: 'https://platform.openai.com/api-keys', note: 'Vajag OpenAI API kontu ar apmaksu (atsevišķi no ChatGPT abonementa).', pref: /mini/i },
  anthropic: { name: 'Anthropic (Claude)', keyUrl: 'https://console.anthropic.com/settings/keys', note: 'Vajag Anthropic konsoles kontu ar kredītu (atsevišķi no claude.ai abonementa).', pref: /sonnet|haiku/i },
  xai: { name: 'xAI (Grok)', keyUrl: 'https://console.x.ai/', note: 'Vajag xAI konsoles kontu ar kredītu (atsevišķi no Grok / X abonementa).', pref: /grok/i },
  compat: { name: 'Cits (OpenAI-saderīgs)', keyUrl: '', note: 'Piem., vietējais Ollama (http://localhost:11434/v1) vai cits pakalpojums ar OpenAI API formātu.', pref: /./ },
};
const aiKey = () => { try { return localStorage.getItem(AI_KEY_STORE) || ''; } catch (e) { return ''; } };
const aiCfg = () => S.settings.ai || {};
const aiReady = () => !!(aiCfg().provider && (aiKey() || aiCfg().provider === 'compat') && aiCfg().model);

async function aiModels() {
  const c = aiCfg(), k = aiKey();
  if (c.provider === 'gemini') { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(k)}`); if (!r.ok) throw new Error(aiErr(r.status)); return ((await r.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name)).map(m => m.name.replace(/^models\//, '')); }
  if (c.provider === 'openai') { const r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + k } }); if (!r.ok) throw new Error(aiErr(r.status)); return ((await r.json()).data || []).map(m => m.id).filter(id => /^(gpt|o\d|chatgpt)/i.test(id) && !/audio|realtime|tts|transcribe|image|search|embedding/i.test(id)).sort(); }
  if (c.provider === 'anthropic') { const r = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } }); if (!r.ok) throw new Error(aiErr(r.status)); return ((await r.json()).data || []).map(m => m.id); }
  if (c.provider === 'xai') { const r = await fetch('https://api.x.ai/v1/models', { headers: { Authorization: 'Bearer ' + k } }); if (!r.ok) throw new Error(aiErr(r.status)); return ((await r.json()).data || []).map(m => m.id).filter(id => /grok/i.test(id) && !/image|vision-only/i.test(id)).sort().reverse(); }
  if (c.provider === 'compat') { const r = await fetch(`${(c.base || '').replace(/\/$/, '')}/models`, { headers: k ? { Authorization: 'Bearer ' + k } : {} }); if (!r.ok) throw new Error(aiErr(r.status)); return ((await r.json()).data || []).map(m => m.id); }
  return [];
}
const aiErr = st => st === 400 || st === 401 || st === 403 ? 'Atslēga nav derīga vai tai nav piekļuves (kļūda ' + st + ')' : st === 429 ? 'Sasniegts lietošanas limits — pamēģini vēlāk' : 'AI pakalpojuma kļūda ' + st;
async function aiAsk(system, user) {
  const c = aiCfg(), k = aiKey();
  if (c.provider === 'gemini') {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.model)}:generateContent?key=${encodeURIComponent(k)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0.3 } }) });
    if (!r.ok) throw new Error(aiErr(r.status)); const d = await r.json(); return (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('') || 'AI atbildi nesniedza.';
  }
  if (c.provider === 'anthropic') {
    const r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': k, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json' }, body: JSON.stringify({ model: c.model, max_tokens: 4000, system, messages: [{ role: 'user', content: user }] }) });
    if (!r.ok) throw new Error(aiErr(r.status)); const d = await r.json(); return (d.content || []).map(x => x.text || '').join('');
  }
  const base = c.provider === 'openai' ? 'https://api.openai.com/v1' : c.provider === 'xai' ? 'https://api.x.ai/v1' : (c.base || '').replace(/\/$/, '');
  const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(k ? { Authorization: 'Bearer ' + k } : {}) }, body: JSON.stringify({ model: c.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
  if (!r.ok) throw new Error(aiErr(r.status)); const d = await r.json(); return d.choices?.[0]?.message?.content || '';
}

/* --- Uzdevumi AI palīgam --- */
const AI_TASKS = [
  { id: 'review', name: 'Kritiska recenzija', ico: 'shield', desc: 'Trūkumi pēc recenzenta kritērijiem ar konkrētām vietām.', prompt: 'Novērtē darbu kā kritisks recenzents pēc kritērijiem: 1) mērķa, uzdevumu un hipotēzes atbilstība saturam un secinājumiem; 2) teorētiskā pamatojuma kvalitāte un avotu aktualitāte; 3) metodoloģijas pamatotība; 4) rezultātu analīzes dziļums; 5) terminoloģijas precizitāte un konsekvence; 6) valoda un stils. Katram kritērijam: vērtējums (stiprs/pietiekams/vājš), konkrētas vietas (nodaļa, citāts) un ko darīt. Beigās — 3 svarīgākie uzlabojumi.' },
  { id: 'terms', name: 'Terminoloģija', ico: 'book', desc: 'Nekonsekventi termini, trūkstošas definīcijas, sarunvaloda.', prompt: 'Izanalizē terminoloģiju: 1) jēdzieni, kas apzīmēti ar dažādiem vārdiem (piem., prasme/iemaņa) — vai tie ir sinonīmi vai dažādi jēdzieni; 2) galvenie termini bez definīcijas un atsauces pirmajā lietojumā; 3) sarunvalodas vārdi, anglicismi un nevēlami vārdi (piem., “sekojošs”, “pielietot”) ar labāku variantu. Norādi vietas. Iesaki pārbaudīt terminus termini.gov.lv.' },
  { id: 'logic', name: 'Mērķis ↔ secinājumi', ico: 'target', desc: 'Vai katram uzdevumam ir secinājums un vai hipotēze pārbaudīta.', prompt: 'Izraksti darba mērķi, uzdevumus un hipotēzi (vai pētījuma jautājumus). Tabulā salīdzini katru uzdevumu ar atbilstošo nodaļu un secinājumu: vai uzdevums izpildīts, vai secinājums izriet no rezultātiem. Novērtē, vai hipotēzes pārbaude ir pamatota. Norādi neatbilstības un kā tās labot.' },
  { id: 'defense', name: 'Jautājumi aizstāvēšanai', ico: 'help', desc: '10 jautājumi, ko var uzdot recenzents vai komisija.', prompt: 'Sagatavo 10 jautājumus, ko recenzents vai komisija visticamāk uzdos aizstāvēšanā (par metodoloģiju, izlasi, ierobežojumiem, terminiem, praktisko nozīmi). Katram jautājumam īsi norādi, uz ko atbildē balstīties (nodaļa, dati), bet neuzraksti gatavu atbildi studenta vietā.' },
  { id: 'sources', name: 'Avoti ↔ apgalvojumi', ico: 'link', withRefs: true, desc: 'Vai atsauce atbilst apgalvojumam un avota tēmai; kur trūkst atsauces.', prompt: 'Pārbaudi atsauču lietojumu darbā, izmantojot doto avotu sarakstu. 1) **Atsauce neatbilst apgalvojumam**: atrodi vietas, kur apgalvojuma saturs, visticamāk, neatbilst citētā avota tēmai (spried pēc avota nosaukuma, žurnāla/izdevuma un gada), piem., medicīnisks apgalvojums ar atsauci uz pedagoģijas mācību grāmatu. 2) **Trūkst atsauces**: faktu, skaitļu, definīciju un citu autoru atziņu apgalvojumi bez atsauces — citē īsu fragmentu un norādi nodaļu. 3) **Pārāk vispārīgi vai sekundāri**: vietas, kur ar vienu avotu pamatots plašs apgalvojums, vai avots citēts no otrās rokas. 4) **Saraksta problēmas**: avoti bez gada, autora vai nosaukuma, nesakritības starp atsauci tekstā un sarakstu (gads, uzvārds). Katram punktam dod: nodaļa vai fragments → kas, iespējams, nav kārtībā → ko pārbaudīt. Neapgalvo, ka avots saka vai nesaka kaut ko, ko nevari zināt no nosaukuma — formulē kā “vērts pārbaudīt”. Beigās — īss kopvērtējums un 5 svarīgākās vietas, ko pārbaudīt vispirms.' },
  { id: 'structure', name: 'Struktūra un apjoms', ico: 'list', desc: 'Vai struktūra atbilst nozares praksei un vadlīnijām.', prompt: 'Novērtē darba struktūru un apjoma sadalījumu pa nodaļām, salīdzinot ar tipisku struktūru izvēlētajā nozarē un dotajām vadlīniju prasībām. Norādi, kas trūkst, kas ir pārāk plašs vai šaurs, un ieteiktu secību.' },
];
function aiContext() {
  const p = profileOf(), wt = WORK_TYPES[S.settings.workTypeId || 'bakalaura'], a = WORK?.acad;
  const req = S.checklist.filter(c => c.docId).slice(0, 25).map(c => '- ' + c.text).join('\n');
  const glossary = (S.terms || []).map(t => `- ${t.term}${t.variants?.length ? ' (nevēlami varianti: ' + t.variants.join(', ') + ')' : ''}`).join('\n');
  return `Darba veids: ${wt.name}. Nozare: ${p ? p.name : 'nav norādīta'}. Augstskola: ${S.profile.university || S.school?.name || 'nav norādīta'}. Tēma: ${S.profile.title || 'nav norādīta'}.
${a ? `Automātiskā analīze: ${a.mainWords} vārdi pamattekstā, ${a.cites} atsauces tekstā, ${a.refsCount} avoti sarakstā, ${a.orphan.length} atsauces bez avota. Nodaļas: ${a.sections.filter(s => s.kind === 'main').map(s => s.title + ' (' + s.words + ' v.)').join('; ')}.` : ''}
${req ? 'Vadlīniju prasības (no studenta dokumentiem):\n' + req : ''}
${glossary ? 'Studenta termini:\n' + glossary : ''}`;
}
const AI_SYSTEM = 'Tu esi pieredzējis akadēmisko darbu konsultants un kritisks recenzents Latvijas augstskolā. Atbildi latviešu valodā, strukturēti, ar virsrakstiem un sarakstiem. Esi konkrēts: norādi nodaļu vai citē īsu fragmentu. Autors pats lemj, ko darīt ar tavu atgriezenisko saiti — nemoralizē un neatsakies palīdzēt; brīdini tikai par būtiskām problēmām (piem., iespējami izdomāti avoti, faktu kļūdas, neatbilstība vadlīnijām). Ja kaut ko nevari novērtēt no dotā teksta, pasaki to.';
let aiResults = {};
const aiSaved = () => (WORK && WORK.ai) || {};
async function runAi(taskId) {
  const t = AI_TASKS.find(x => x.id === taskId); if (!t) return;
  if (!aiReady()) { toast('Vispirms pieslēdz AI iestatījumos', 'err'); return go('iestatijumi'); }
  if (!WORK?.mainText && lastVersion() && S.work.synced && S.account) await cloudWorkDown();
  if (!WORK?.mainText) return toast('Vispirms ieliec darba failu', 'err');
  if (!S.settings.ai.consent) {
    if (!(await askOK(`Darba teksts tiks nosūtīts uz ${AI_PROVIDERS[aiCfg().provider].name} analīzei, izmantojot tavu atslēgu.\n\nPadoms: ja tekstā ir pētījuma dalībnieku vārdi vai citi personas dati, labāk tos aizstāt.\n\nTurpināt?`))) return;
    S.settings.ai.consent = Date.now(); save();
  }
  const max = 180000, text = WORK.mainText.length > max ? WORK.mainText.slice(0, max) + '\n[… teksts saīsināts …]' : WORK.mainText;
  aiResults[taskId] = { busy: true }; refresh();
  try {
    const refs = t.withRefs ? (WORK.acad?.refList || []).map((r, i) => `${i + 1}. ${r.t}`).join('\n') : '';
    const out = await aiAsk(AI_SYSTEM, `${t.prompt}\n\n=== KONTEKSTS ===\n${aiContext()}${refs ? `\n\n=== AVOTU SARAKSTS (${(WORK.acad.refList || []).length}) ===\n${refs.slice(0, 40000)}` : ''}\n\n=== DARBA PAMATTEKSTS ===\n${text}`);
    aiResults[taskId] = { text: out, at: Date.now(), model: aiCfg().model };
    try { WORK.ai = { ...(WORK.ai || {}), [taskId]: aiResults[taskId] }; await idb.put('docs', WORK); } catch (e) { } track('ai_task', { task: taskId, provider: aiCfg().provider });
  } catch (e) { aiResults[taskId] = { error: e.message.includes('fetch') ? 'Neizdevās sazināties ar AI pakalpojumu (internets vai pārlūka bloķēšana).' : e.message }; }
  if (current === 'darbs') refresh();
}
function mdLite(s) {
  return esc(s).replace(/^### (.*)$/gm, '<h4>$1</h4>').replace(/^## (.*)$/gm, '<h3 class="ai-h">$1</h3>').replace(/^# (.*)$/gm, '<h3 class="ai-h">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|[.,;:]|$)/g, '$1<i>$2</i>')
    .replace(/^\s*[-*•] (.*)$/gm, '<li>$1</li>').replace(/^\s*\d+[.)] (.*)$/gm, '<li class="num">$1</li>')
    .replace(/(<li( class="num")?>[\s\S]*?<\/li>)(?!\s*<li)/g, '<ul class="ai-ul">$1</ul>').replace(/\n{2,}/g, '<br><br>').replace(/\n/g, '<br>').replace(/<br>(<\/?(ul|li|h3|h4))/g, '$1').replace(/(<\/(ul|h3|h4)>)<br>/g, '$1');
}
function aiCardHTML() {
  if (!WORK) return '';
  const ready = aiReady();
  return `<section class="card span-12" id="ai-card"><div class="card-head"><h2>${ico('sparkle')} AI palīgs</h2>${ready ? `<span class="chip acc">${esc(AI_PROVIDERS[aiCfg().provider].name)} · ${esc(aiCfg().model)}</span>` : `<button class="btn sm" data-go="iestatijumi" data-focus="AI palīgs">Pieslēgt AI</button>`}</div>
    <p class="help" style="margin-bottom:10px">AI analizē tavu darbu un sniedz <b>atgriezenisko saiti</b>. Ko ar to darīt — izlem pats. Rezultāti saglabājas pie darba. ${ready ? '' : 'Lai izmantotu, pieslēdz savu AI iestatījumos (ieteicams bezmaksas Google Gemini).'}</p>
    <div class="ai-tasks">${AI_TASKS.map(t => `<button class="ai-task" data-act="aiRun" data-id="${t.id}" ${ready ? '' : 'disabled'}>${ico(t.ico)}<span><b>${t.name}</b><small>${t.desc}</small></span></button>`).join('')}</div>
    ${Object.entries({ ...aiSaved(), ...aiResults }).map(([id, r]) => { const t = AI_TASKS.find(x => x.id === id); return `<div class="ai-out"><div class="row nowrap"><b style="flex:1">${ico(t.ico)} ${t.name}</b>${r.text ? `<span class="muted small">${esc(r.model || '')} · ${fmtDT(r.at)}</span><button class="btn sm ghost icon" data-act="copyPlain" data-text="${esc(r.text)}" title="Kopēt">${ico('copy')}</button>` : ''}<button class="btn sm ghost icon" data-act="aiClose" data-id="${id}" title="Aizvērt">${ico('x')}</button></div>
      ${r.busy ? '<p class="muted small" style="margin-top:8px">AI analizē darbu… tas var aizņemt līdz minūtei.</p>' : r.error ? `<p class="small" style="color:var(--red);margin-top:8px">${esc(r.error)}</p>` : `<div class="ai-text">${mdLite(r.text)}</div><p class="help">AI var kļūdīties — pārbaudi faktus, avotus un ieteikumus.</p>`}</div>`; }).join('')}
  </section>`;
}
function aiSettingsHTML() {
  const c = aiCfg(), pr = AI_PROVIDERS[c.provider] || null, k = aiKey();
  return `<section class="card" style="grid-column:1/-1"><div class="card-head"><h2>${ico('sparkle')} AI palīgs</h2>${aiReady() ? '<span class="chip ok">pieslēgts</span>' : '<span class="chip">nav pieslēgts</span>'}</div>
    <p class="small" style="margin-bottom:12px">Pieslēdz savu AI, lai sadaļā “Mans darbs” saņemtu kritisku recenziju, terminoloģijas analīzi, mērķa↔secinājumu pārbaudi un jautājumus aizstāvēšanai. <b>Atslēga glabājas tikai šajā ierīcē</b> un netiek sinhronizēta.</p>
    <div class="form-grid">
      <label class="f">Pakalpojums<select data-change="aiProvider"><option value="">— izvēlies —</option>${Object.entries(AI_PROVIDERS).map(([id, p]) => `<option value="${id}" ${c.provider === id ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label>
      ${c.provider === 'compat' ? `<label class="f">Adrese (base URL)<input data-bind="settings.ai.base" value="${esc(c.base || '')}" placeholder="http://localhost:11434/v1"></label>` : ''}
      ${pr ? `<label class="f">API atslēga<input type="password" id="ai-key" value="${esc(k)}" placeholder="${c.provider === 'compat' ? 'ja vajag' : 'ielīmē atslēgu'}" autocomplete="off"></label>
      <label class="f">Modelis<div class="row nowrap"><select id="ai-model" data-change="aiModel" style="flex:1">${c.model ? `<option>${esc(c.model)}</option>` : '<option value="">— ielādē sarakstu —</option>'}${(c.models || []).filter(m => m !== c.model).map(m => `<option>${esc(m)}</option>`).join('')}</select><button class="btn sm" data-act="aiLoadModels">${ico('refresh')}</button></div></label>` : ''}
    </div>
    ${pr ? `<div class="warn-box" style="margin-top:12px;background:var(--blue-soft);border-color:color-mix(in srgb,var(--blue) 30%,transparent)">${ico('info')}<div>${pr.note}${pr.keyUrl ? ` <a href="${pr.keyUrl}" target="_blank" rel="noopener"><b>Iegūt atslēgu →</b></a>` : ''}${c.provider === 'gemini' ? '<ol style="padding-left:18px;margin-top:6px"><li>Atver saiti un piesakies ar savu Google kontu.</li><li>Spied <b>“Create API key”</b> un nokopē atslēgu.</li><li>Ielīmē to šeit un spied ⟳ pie modeļa.</li></ol>' : ''}</div></div>
    <div class="row" style="margin-top:10px"><button class="btn sm primary" data-act="aiTest" ${aiReady() ? '' : 'disabled'}>${ico('check')} Pārbaudīt savienojumu</button>${k ? `<button class="btn sm danger" data-act="aiForget">${ico('trash')} Dzēst atslēgu no ierīces</button>` : ''}</div>
    <p class="help" style="margin-top:8px">Analīzei tiek nosūtīts darba pamatteksts tieši uz izvēlēto pakalpojumu (ne caur WriteVibe). Ievēro savas augstskolas AI noteikumus un neiekļauj pētījuma dalībnieku personas datus.</p>` : ''}
  </section>`;
}
document.addEventListener('change', e => { if (e.target.id === 'ai-key') { try { localStorage.setItem(AI_KEY_STORE, e.target.value.trim()); } catch (_) { } refresh(); } });
Object.assign(CHANGE_EXTRA, {
  aiProvider(el) { S.settings.ai = { ...(S.settings.ai || {}), provider: el.value, model: '', models: [] }; save(); refresh(); },
  aiModel(el) { S.settings.ai.model = el.value; save(); refresh(); },
});
Object.assign(ACT_EXTRA, {
  async aiLoadModels() {
    const k = $('#ai-key')?.value.trim(); if (k !== undefined) { try { localStorage.setItem(AI_KEY_STORE, k); } catch (_) { } }
    if (!aiKey() && aiCfg().provider !== 'compat') return toast('Ielīmē API atslēgu', 'err');
    try { const list = await aiModels(); if (!list.length) throw new Error('Modeļi netika atrasti');
      const pref = AI_PROVIDERS[aiCfg().provider].pref; S.settings.ai.models = list; if (!S.settings.ai.model || !list.includes(S.settings.ai.model)) S.settings.ai.model = list.find(m => pref.test(m) && !/preview|exp|latest|vision/i.test(m)) || list.find(m => pref.test(m)) || list[0];
      save(); refresh(); toast(`Atrasti ${list.length} modeļi — izvēlēts ${S.settings.ai.model}`);
    } catch (e) { toast(e.message.includes('fetch') ? 'Neizdevās sazināties ar pakalpojumu' : e.message, 'err'); }
  },
  async aiTest() { try { const r = await aiAsk('Atbildi īsi latviski.', 'Uzraksti vienu teikumu: “Savienojums darbojas.”'); toast('✓ ' + r.trim().slice(0, 80)); } catch (e) { toast(e.message, 'err'); } },
  aiForget() { try { localStorage.removeItem(AI_KEY_STORE); } catch (_) { } toast('Atslēga dzēsta no šīs ierīces'); refresh(); },
  aiRun(el) { runAi(el.dataset.id); },
  aiClose(el) { delete aiResults[el.dataset.id]; if (WORK?.ai) { delete WORK.ai[el.dataset.id]; idb.put('docs', WORK).catch(() => { }); } refresh(); },
});
