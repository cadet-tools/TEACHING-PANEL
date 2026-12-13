/* =========================================================
   RAKSTĪŠANAS ATBALSTS: uzvedņu bibliotēka katram darba posmam
   un AI rakstīšanas darbnīca. Nekas netiek aizliegts — students
   pats izlemj, ko izmantot; rīks tikai palīdz strādāt ātrāk.
   ========================================================= */
const PROMPT_GROUPS = [
  { id: 'tema', name: 'Tēma un plāns', items: [
    ['Tēmas idejas', 'Piedāvā 10 tēmas ([darba veids], nozare: [nozare]), kas saistītas ar “[tēma]”. Katrai: aktualitāte 1 teikumā, iespējamais pētījuma mērķis, empīriskā daļa (kā savākt datus) un risks. Atzīmē 3 vieglāk izpildāmās.'],
    ['Mērķis, uzdevumi, hipotēze', 'Manam darbam “[tēma]” ([darba veids], nozare: [nozare]) noformulē: pētījuma objektu, priekšmetu, mērķi, 4–5 uzdevumus (darbības vārdi: analizēt, izstrādāt, aprobēt, izvērtēt…), hipotēzi vai pētījuma jautājumus un piemērotas metodes. Dod 2 variantus.'],
    ['Darba plāns pa nedēļām', 'Izveido darba izstrādes plānu līdz [termiņš] darbam “[tēma]” ([darba veids]): pa nedēļām, ar konkrētiem soļiem (literatūra, metodika, datu vākšana, analīze, rakstīšana, labošana), starptermiņiem un rezervi.'],
    ['Satura rādītājs', 'Izveido detalizētu satura rādītāju darbam “[tēma]” ([darba veids], nozare: [nozare]): nodaļas un apakšnodaļas ar 1–2 teikumu aprakstu, ko katrā rakstīt, un aptuveno apjomu lappusēs (kopā ~[apjoms] lpp.).'],
  ] },
  { id: 'teorija', name: 'Literatūra un teorija', items: [
    ['Avotu meklēšanas atslēgvārdi', 'Tēmai “[tēma]” sagatavo meklēšanas atslēgvārdus latviski un angliski, sinonīmus un Būla vaicājumus (AND/OR) Google Scholar, ERIC, PubMed, ScienceDirect. Ieteic, kādu veidu avotus meklēt (pētījumi, pārskati, metaanalīzes).'],
    ['Literatūras apskata struktūra', 'Izveido literatūras apskata struktūru tēmai “[tēma]”: galvenās tēmas un apakštēmas loģiskā secībā, kādi jēdzieni jādefinē, kur salīdzināt autoru viedokļus un kā pāriet uz pētījuma daļu.'],
    ['Avota kopsavilkums', 'Izveido strukturētu kopsavilkumu šim avotam manam darbam par “[tēma]”: galvenā ideja, metode, rezultāti, kas noderīgs manam darbam, citējamās atziņas (ar lappusēm, ja redzamas). Teksts:\n[ielīmē avota tekstu vai kopsavilkumu]'],
    ['Autoru viedokļu salīdzinājums', 'Salīdzini šo autoru viedokļus par [jēdziens] tabulā (autors, gads, definīcija/atziņa, līdzības, atšķirības) un uzraksti 1 rindkopu akadēmiskā stilā ar atsaucēm (Autors, gads):\n[ielīmē piezīmes par avotiem]'],
    ['Teorētiskās rindkopas melnraksts', 'Uzraksti akadēmisku rindkopu (~150 vārdi) latviski par [apakštēma] manam darbam “[tēma]”, izmantojot TIKAI šos avotus un atsauces formātā (Autors, gads). Neizdomā avotus:\n[ielīmē avotus un piezīmes]'],
    ['Jēdzienu definīcijas', 'Manam darbam “[tēma]” sastādi galveno jēdzienu sarakstu ar definīcijām no dažādiem autoriem un ieteic, kuru definīciju izmantot kā darba definīciju un kāpēc. Pārbaudi terminus termini.gov.lv.'],
  ] },
  { id: 'metode', name: 'Metodoloģija', items: [
    ['Metodoloģijas apraksts', 'Uzraksti metodoloģijas nodaļas melnrakstu darbam “[tēma]” ([darba veids]): pētījuma dizains, izlase ([dalībnieki]), metodes ([metodes]), pētījuma norise, datu apstrāde, ētika un ierobežojumi. Akadēmisks stils, pagātne.'],
    ['Anketa / intervijas jautājumi', 'Izveido [anketu/interviju] pētījumam “[tēma]” ar [skaits] jautājumiem, sagrupētus pa tēmām, ar atbilžu skalām (Likerta u. c.). Pievieno ievadtekstu respondentiem un piekrišanas teikumu.'],
    ['Eksperimenta plāns', 'Izveido eksperimenta / aprobācijas plānu tēmai “[tēma]”: grupas, ilgums, nodarbību saturs, mērījumi pirms un pēc, kritēriji, kā novērtēt efektivitāti un kādu statistiku lietot.'],
    ['Statistikas metodes izvēle', 'Man ir dati: [apraksti datus — grupas, mainīgie, skalas, izlases lielums]. Ieteic piemērotas statistikas metodes (aprakstošā statistika, t-tests/Manna-Vitnija, korelācija u. c.), kā pārbaudīt pieņēmumus un kā aprakstīt rezultātus darbā.'],
  ] },
  { id: 'rezultati', name: 'Rezultāti un secinājumi', items: [
    ['Rezultātu apraksts', 'Uzraksti rezultātu nodaļas tekstu no šiem datiem/tabulām akadēmiskā stilā: galvenie rādītāji, salīdzinājumi, atsauces uz tabulām un attēliem (1. tabula, 1. attēls). Nepievieno secinājumus, ko dati nepamato:\n[ielīmē datus]'],
    ['Rezultātu interpretācija (diskusija)', 'Interpretē šos rezultātus un salīdzini ar literatūru (autori no mana darba: [autori]). Kas apstiprina, kas atšķiras, iespējamie iemesli, praktiskā nozīme, ierobežojumi:\n[ielīmē rezultātus]'],
    ['Secinājumi pēc uzdevumiem', 'No šiem rezultātiem un uzdevumiem uzraksti secinājumus: katram uzdevumam 1–3 secinājumi, beigās hipotēzes apstiprinājums/noraidījums un priekšlikumi praksei.\nUzdevumi: [uzdevumi]\nRezultāti: [rezultāti]'],
    ['Priekšlikumi', 'Uzraksti 5–8 konkrētus priekšlikumus ([kam: skolotājiem, skolai, treneriem…]), kas izriet no mana pētījuma rezultātiem par “[tēma]”. Katram — kas, kā un kāpēc.'],
  ] },
  { id: 'ievads', name: 'Ievads, anotācija, summary', items: [
    ['Ievada melnraksts', 'Uzraksti ievadu darbam “[tēma]” ([darba veids], nozare: [nozare]): aktualitāte ar atsaucēm (izmanto tikai šos avotus: [avoti]), problēma, objekts, priekšmets, mērķis, uzdevumi, hipotēze, metodes, darba struktūra. ~1,5–2 lpp.'],
    ['Anotācija (LV)', 'Uzraksti anotāciju latviski (900–1500 zīmes) manam darbam: tēma, mērķis, metodes, galvenie rezultāti, secinājumi un 5 atslēgvārdi. Teksts:\n[ielīmē ievadu un secinājumus]'],
    ['Summary (EN)', 'Translate and adapt this Latvian annotation into an academic English summary (same length) with 5 keywords. Keep terminology consistent:\n[ielīmē anotāciju]'],
  ] },
  { id: 'valoda', name: 'Valoda, stils, apjoms', items: [
    ['Akadēmiskais stils', 'Uzlabo šo tekstu akadēmiskā latviešu valodā: precīzāki termini, bezpersonisks stils, bez sarunvalodas un anglicismiem, saglabā atsauces un nozīmi. Parādi izmaiņas:\n[ielīmē tekstu]'],
    ['Pārfrāzēšana', 'Pārfrāzē šo tekstu savos vārdos akadēmiskā stilā, saglabājot nozīmi un atsauces (Autors, gads). Dod 2 variantus:\n[ielīmē tekstu]'],
    ['Paplašināt', 'Paplašini šo rindkopu līdz ~[vārdi] vārdiem ar skaidrojumiem, piemēriem un sasaisti ar manu tēmu “[tēma]”. Jaunām atziņām norādi, kur vajag atsauci [AVOTS]:\n[ielīmē tekstu]'],
    ['Saīsināt', 'Saīsini šo tekstu par ~[procenti]%, saglabājot galvenās domas, atsauces un akadēmisko stilu:\n[ielīmē tekstu]'],
    ['Loģika un pārejas', 'Uzlabo šīs nodaļas loģisko plūdumu: pārejas starp rindkopām, atkārtojumi, secība. Ieteic, ko pārkārtot, un uzraksti uzlabotās pārejas:\n[ielīmē tekstu]'],
    ['Pareizrakstība', 'Izlabo pareizrakstības, gramatikas un pieturzīmju kļūdas šajā latviešu tekstā. Neizmaini saturu. Saraksti labojumus:\n[ielīmē tekstu]'],
  ] },
  { id: 'avoti', name: 'Avoti un noformējums', items: [
    ['Avotu saraksta noformēšana', 'Noformē šos avotus pēc [APA 7 / ISO 690] latviešu variantā, sakārto alfabētiski (vispirms latīņu, tad kirilica, ja vajag). Atzīmē, kur trūkst datu:\n[ielīmē avotus]'],
    ['Atsauces tekstā', 'Pārbaudi atsauces šajā tekstā: vai formāts (Autors, gads) ir vienots, vai “u. c.” lietots pareizi, vai katrai atsaucei ir avots sarakstā:\nTeksts: [teksts]\nSaraksts: [saraksts]'],
    ['Apgalvojumi bez avota', 'Atrodi šajā tekstā apgalvojumus (fakti, skaitļi, definīcijas, citu autoru atziņas), kuriem vajadzīga atsauce, un ieteic, kāda veida avotu meklēt katram:\n[ielīmē tekstu]'],
  ] },
  { id: 'aizstav', name: 'Aizstāvēšana', items: [
    ['Prezentācijas plāns', 'Izveido 10–12 slaidu aizstāvēšanas prezentācijas plānu manam darbam (7–10 min): katram slaidam virsraksts, 3 punkti un ko teikt. Darba kopsavilkums:\n[ielīmē anotāciju un secinājumus]'],
    ['Runas teksts', 'Uzraksti aizstāvēšanas runu (~[minūtes] min) pēc šiem slaidiem, vienkāršā, pārliecinošā valodā:\n[ielīmē slaidu plānu]'],
    ['Recenzenta jautājumi', 'Sagatavo 15 iespējamos recenzenta un komisijas jautājumus manam darbam un katram īsu atbildes plānu. Iekļauj neērtos jautājumus par izlasi, metodēm un ierobežojumiem. Darbs:\n[ielīmē ievadu, metodoloģiju, secinājumus]'],
    ['Atbilde uz recenziju', 'Palīdzi sagatavot atbildes uz recenzenta piezīmēm: katrai piezīmei — vai piekrītu, kā skaidroju, ko labošu. Piezīmes:\n[ielīmē recenziju]'],
  ] },
];
// Aizpilda zināmos [laukus] ar studenta datiem
function fillPrompt(p) {
  const wt = WORK_TYPES[S.settings.workTypeId || 'bakalaura'], prof = typeof profileOf === 'function' ? profileOf() : null;
  const dl = S.settings.deadline ? new Date(S.settings.deadline).toLocaleDateString('lv-LV') : '';
  const map = { 'darba veids': wt?.name?.toLowerCase(), 'tēma': S.profile.title, 'nozare': prof?.name, 'termiņš': dl, 'apjoms': wt?.pages, 'bakalaura/maģistra': wt?.name?.toLowerCase() };
  return p.replace(/\[([^\]]+)\]/g, (m, k) => map[k.toLowerCase()] ? map[k.toLowerCase()] : m);
}
function promptLibraryHTML() {
  const filled = !!(S.profile.title || S.settings.profile);
  return `<section class="card" style="margin-top:16px" id="prompt-lib"><div class="card-head"><h2>${ico('copy')} Uzvedņu bibliotēka</h2><span class="muted small">${PROMPT_GROUPS.reduce((a, g) => a + g.items.length, 0)} uzvednes katram darba posmam</span></div>
    <p class="help" style="margin-bottom:10px">Kopē uzvedni un ielīmē jebkurā AI (ChatGPT, Claude, Gemini u. c.) vai izmanto <b>Rakstīšanas darbnīcā</b> sadaļā “Mans darbs”. ${filled ? 'Tavs darba veids, tēma un nozare jau ir ielikti.' : 'Ieraksti darba nosaukumu un nozari Iestatījumos — tad tie automātiski ielīmēsies uzvednēs.'} Pārējos <b>[laukus]</b> aizstāj pats.</p>
    ${PROMPT_GROUPS.map((g, gi) => `<details class="pgroup" ${gi === 0 ? 'open' : ''}><summary><b>${esc(g.name)}</b> <span class="muted small">${g.items.length}</span></summary>
      <div class="grid cols-2" style="margin-top:8px">${g.items.map(([n, p]) => { const f = fillPrompt(p); return `<div class="prompt"><div class="row nowrap"><b style="flex:1">${esc(n)}</b><button class="btn sm" data-act="copyPlain" data-text="${esc(f)}">${ico('copy')} Kopēt</button></div><p class="small muted" style="white-space:pre-wrap">${esc(f)}</p></div>`; }).join('')}</div></details>`).join('')}
  </section>`;
}

/* ---------- AI rakstīšanas darbnīca (Mans darbs) ---------- */
const WRITE_TASKS = [
  ['draft', 'Melnraksts no piezīmēm', 'Pārvērt manas piezīmes sakarīgā akadēmiskā tekstā (rindkopās) latviski. Saglabā atsauces (Autors, gads); kur vajag avotu, liec [AVOTS].'],
  ['style', 'Uzlabot akadēmisko stilu', 'Uzlabo šo tekstu akadēmiskā latviešu valodā: precīzi termini, bezpersonisks stils, bez sarunvalodas un anglicismiem, saglabā nozīmi un atsauces. Vispirms dod uzlaboto tekstu, tad īsu izmaiņu sarakstu.'],
  ['para', 'Pārfrāzēt', 'Pārfrāzē šo tekstu akadēmiskā stilā savos vārdos, saglabājot nozīmi un atsauces. Dod 2 atšķirīgus variantus.'],
  ['expand', 'Paplašināt', 'Paplašini šo tekstu aptuveni divreiz ar skaidrojumiem, piemēriem un sasaisti ar darba tēmu. Jaunām atziņām liec [AVOTS], ja tām vajag atsauci.'],
  ['shorten', 'Saīsināt', 'Saīsini šo tekstu aptuveni par trešdaļu, saglabājot galvenās domas, atsauces un akadēmisko stilu.'],
  ['spell', 'Pareizrakstība un gramatika', 'Izlabo pareizrakstības, gramatikas un pieturzīmju kļūdas. Saturu nemaini. Dod izlaboto tekstu un labojumu sarakstu.'],
  ['intro', 'Ievads', 'Uzraksti darba ievada melnrakstu, izmantojot darba tekstu un manas piezīmes: aktualitāte (ar atsaucēm no darba), problēma, objekts, priekšmets, mērķis, uzdevumi, hipotēze, metodes, struktūra.', true],
  ['concl', 'Secinājumi un priekšlikumi', 'No darba rezultātiem un uzdevumiem uzraksti secinājumus (katram uzdevumam) un priekšlikumus praksei. Izmanto tikai to, kas izriet no darba.', true],
  ['annot', 'Anotācija + Summary', 'Uzraksti anotāciju latviski (900–1500 zīmes) ar 5 atslēgvārdiem un tās tulkojumu akadēmiskā angļu valodā (Summary + Keywords).', true],
  ['results', 'Rezultātu apraksts', 'Pārvērt šos datus/tabulas rezultātu nodaļas tekstā akadēmiskā stilā ar atsaucēm uz tabulām un attēliem.'],
  ['discuss', 'Diskusija ar literatūru', 'Interpretē šos rezultātus un salīdzini ar darbā izmantoto literatūru (autori no darba avotu saraksta). Kas sakrīt, kas atšķiras, kāpēc, praktiskā nozīme, ierobežojumi.', true],
  ['refs', 'Avotu noformēšana', 'Noformē šos avotus pēc darba citēšanas stila latviešu variantā un sakārto alfabētiski. Atzīmē, kur trūkst datu.'],
  ['free', 'Mans uzdevums', ''],
];
let writeOut = null;
function writeShopHTML() {
  const ready = aiReady(), sel = S.ui?.writeTask || 'draft';
  const t = WRITE_TASKS.find(x => x[0] === sel) || WRITE_TASKS[0];
  return `<section class="card span-12" id="write-shop"><div class="card-head"><h2>${ico('pen')} Rakstīšanas darbnīca</h2>${ready ? `<span class="chip acc">${esc(AI_PROVIDERS[aiCfg().provider].name)}</span>` : `<button class="btn sm" data-go="iestatijumi" data-focus="AI palīgs">Pieslēgt AI</button>`}</div>
    <p class="help" style="margin-bottom:10px">Ielīmē fragmentu, piezīmes vai datus, izvēlies uzdevumu — AI sagatavos tekstu, ko vari kopēt uz Word un pielāgot. ${ready ? '' : 'Vispirms pieslēdz savu AI Iestatījumos (bezmaksas Google Gemini).'} Gatavas uzvednes citiem AI — sadaļā <a href="#riki" data-go="riki" data-focus="#prompt-lib">Rīki → Uzvedņu bibliotēka</a>.</p>
    <div class="wshop-tasks">${WRITE_TASKS.map(([id, n]) => `<button class="btn sm ${id === sel ? 'primary' : ''}" data-act="writeTask" data-id="${id}">${esc(n)}</button>`).join('')}</div>
    ${sel === 'free' ? `<label class="f" style="margin-top:10px">Ko AI jāizdara<input id="ws-free" placeholder="Piem., uzraksti 1.2. apakšnodaļas plānu par līdzsvara attīstību" value="${esc(S.ui?.writeFree || '')}"></label>` : `<p class="small muted" style="margin-top:8px">${esc(t[2])}${t[3] ? ' <b>Izmanto arī ielikto darbu.</b>' : ''}</p>`}
    <textarea id="ws-in" rows="7" placeholder="Ielīmē savu tekstu, piezīmes vai datus…" style="margin-top:8px">${esc(S.ui?.writeIn || '')}</textarea>
    <div class="row" style="margin-top:8px"><button class="btn primary" data-act="writeRun" ${ready ? '' : 'disabled'}>${ico('sparkle')} Sagatavot</button><label class="row nowrap small"><input type="checkbox" id="ws-ctx" ${t[3] || S.ui?.writeCtx ? 'checked' : ''}> pievienot darba tekstu kontekstam</label></div>
    ${writeOut ? `<div class="ai-out" style="margin-top:12px">${writeOut.busy ? `<p class="muted">${ico('refresh')} AI raksta…</p>` : writeOut.error ? `<p class="err-text">${esc(writeOut.error)}</p>` : `<div class="row nowrap"><b style="flex:1">${esc(writeOut.title)}</b><button class="btn sm" data-act="copyPlain" data-text="${esc(writeOut.text)}">${ico('copy')} Kopēt</button><button class="btn sm" data-act="writeToNotes">💡 Uz piezīmēm</button></div><div class="ai-md">${mdLite(writeOut.text)}</div>`}</div>` : ''}
  </section>`;
}
Object.assign(ACT_EXTRA, {
  writeTask(el) { S.ui = S.ui || {}; const i = $('#ws-in'); if (i) S.ui.writeIn = i.value; S.ui.writeTask = el.dataset.id; save(); refresh(); },
  async writeRun() {
    const i = $('#ws-in'), txt = (i?.value || '').trim(), sel = S.ui?.writeTask || 'draft', t = WRITE_TASKS.find(x => x[0] === sel);
    const free = $('#ws-free')?.value.trim() || '', useCtx = $('#ws-ctx')?.checked;
    S.ui = S.ui || {}; S.ui.writeIn = i?.value || ''; S.ui.writeFree = free; S.ui.writeCtx = useCtx; save();
    const instr = sel === 'free' ? free : t[2]; if (!instr) return toast('Ieraksti, ko AI jāizdara', 'err');
    if (!txt && !useCtx) return toast('Ielīmē tekstu vai atzīmē “pievienot darba tekstu”', 'err');
    if (useCtx && !WORK?.mainText && lastVersion() && S.work.synced && S.account) await cloudWorkDown();
    if (!S.settings.ai.consent) { if (!(await askOK(`Teksts tiks nosūtīts uz ${AI_PROVIDERS[aiCfg().provider].name}, izmantojot tavu atslēgu. Turpināt?`))) return; S.settings.ai.consent = Date.now(); save(); }
    writeOut = { busy: true }; refresh();
    const sys = 'Tu esi akadēmiskā rakstīšanas palīgs latviešu valodā. Izpildi uzdevumu pilnībā un kvalitatīvi, akadēmiskā stilā, saglabājot autora domu un atsauces. Neizdomā avotus — ja vajag atsauci, liec [AVOTS]. Atbildi tikai ar rezultātu (un īsām piezīmēm, ja prasīts).';
    const ctx = useCtx && WORK?.mainText ? `\n\n=== DARBA KONTEKSTS ===\n${aiContext()}\n${WORK.mainText.slice(0, 150000)}${WORK.acad?.refList ? '\n\n=== AVOTU SARAKSTS ===\n' + WORK.acad.refList.map(r => r.t).join('\n').slice(0, 30000) : ''}` : `\n\n=== KONTEKSTS ===\n${aiContext()}`;
    try {
      const out = await aiAsk(sys, `${instr}${txt ? `\n\n=== MANS TEKSTS ===\n${txt}` : ''}${ctx}`);
      writeOut = { title: sel === 'free' ? free.slice(0, 60) : t[1], text: out, at: Date.now() }; track('ai_write', { task: sel });
    } catch (e) { writeOut = { error: e.message }; }
    if (current === 'darbs') refresh();
  },
  writeToNotes() { if (!writeOut?.text) return; noteSnapshot(S.scratch, 'pirms AI teksta'); S.scratch = (S.scratch ? S.scratch + '\n\n' : '') + writeOut.text; save(); toast('Pievienots piezīmēm', 'ok'); },
});
