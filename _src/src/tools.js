/* =========================================================
   LAPA: Rīki — ārējo rīku katalogs + iebūvētie tīrītāji
   ========================================================= */
const TOOL_CATS = ['Valoda un stils', 'Tulkošana un vieglā valoda', 'Terminoloģija un vārdnīcas', 'Avoti un literatūra', 'AI palīgi', 'Rakstīšana un noformēšana'];
const TOOLS = [
  /* --- Valoda un stils --- */
  { id: 'grammarly', cat: 'Valoda un stils', name: 'Grammarly', url: 'https://app.grammarly.com/', free: 'Bezmaksas ar limitiem',
    desc: 'Angļu valodas gramatikas, pieturzīmju un stila pārbaude reāllaikā.',
    feats: ['Pareizrakstība, gramatika, pieturzīmes', 'Skaidrība, vārdu atkārtojumi, pārāk gari teikumi', 'Mērķa iestatījumi: akadēmisks stils, formāls tonis', 'Premium: teikumu pārrakstīšana, plaģiāta pārbaude'],
    tips: ['Lieto <b>Summary/Abstract</b> un angļu valodas citātiem — <b>latviešu valodu Grammarly nepārbauda</b>', 'Dokumenta iestatījumos izvēlies “Academic” un vienu angļu variantu (UK vai US)', 'Nepieņem visus ieteikumus automātiski — terminiem un citātiem jāpaliek nemainītiem'] },
  { id: 'neuralwriter', cat: 'Valoda un stils', name: 'NeuralWriter', url: 'https://neuralwriter.com/lv/', free: 'Bezmaksas ar limitiem',
    desc: 'Teksta pārfrāzēšana, gramatikas pārbaude un kopsavilkumi daudzās valodās, arī latviski.',
    feats: ['Pārfrāzēšana vairākos režīmos (formāls, vienkāršs u. c.)', 'Gramatikas un pareizrakstības pārbaude', 'Kopsavilkumu veidošana garam tekstam', 'Tulkošana'],
    tips: ['Izmanto, lai <b>uzlabotu sava teksta skaidrību</b> — pēc tam vienmēr pārlasi un labo', 'Pārbaudi, vai nav mainījusies nozīme un vai termini palikuši precīzi', 'Pārfrāzēta cita autora doma <b>joprojām prasa atsauci</b> uz avotu', 'Nepārfrāzē tiešos citātus un definīcijas no normatīvajiem aktiem'] },
  { id: 'humanize', cat: 'Valoda un stils', name: 'Humanize AI Text', url: 'https://humanizeaitext.ai/lv', free: 'Bezmaksas ar limitiem',
    desc: 'Pārveido AI ģenerētu tekstu, lai tas skanētu dabiskāk un cilvēciskāk; pieejams latviešu valodā.',
    feats: ['Teksta pārrakstīšana dabiskākā stilā', 'Vairāki pārrakstīšanas režīmi', 'Darbojas ar latviešu un citām valodām'],
    tips: ['Pēc pārveides pārlasi tekstu: pārbaudi nozīmi, terminus un faktus', 'Citātiem un definīcijām jāpaliek nemainītiem, un atsauces jāsaglabā', 'Lietotājs pats atbild par rīka izmantošanu atbilstoši savas augstskolas noteikumiem'] },
  { id: 'valoda', cat: 'Valoda un stils', name: 'Latviešu valodas aģentūra', url: 'https://valoda.lv/', free: 'Bezmaksas',
    desc: 'Valodas konsultācijas, ieteikumi par pareizrakstību un valodas lietojumu.',
    feats: ['Atbildes uz biežākajiem valodas jautājumiem', 'Iespēja uzdot savu valodas jautājumu', 'Mācību un metodiskie materiāli'],
    tips: ['Noder, ja nav skaidrs, kā pareizi rakstīt terminu, saīsinājumu vai skaitli'] },
  /* --- Tulkošana --- */
  { id: 'hugo', cat: 'Tulkošana un vieglā valoda', name: 'Hugo.lv', url: 'https://hugo.gov.lv/#/', free: 'Bezmaksas',
    desc: 'Valsts valodas tehnoloģiju platforma: mašīntulkošana, teksta vienkāršošana un runas tehnoloģijas latviešu valodai.',
    feats: ['Teksta un dokumentu tulkošana (saglabā formatējumu)', '<b>Teksta pārveide vieglākā valodā</b> — sarežģītu akadēmisku tekstu var padarīt saprotamāku', 'Runas atpazīšana (diktēšana) un teksta nolasīšana balsī'],
    tips: ['Ja svešvalodas raksts vai akadēmiski termini traucē saprast — pārtulko vai vienkāršo, lai saprastu būtību', 'Darbā raksti pats ar saviem vārdiem un precīziem terminiem; vienkāršotais teksts ir tikai izpratnei'] },
  { id: 'tilde', cat: 'Tulkošana un vieglā valoda', name: 'Tilde tulkotājs', url: 'https://translate.tilde.com/', free: 'Bezmaksas pamata versija',
    desc: 'Latviešu valodai pielāgota mašīntulkošana ar labu terminoloģijas un gramatikas kvalitāti.',
    feats: ['Teksta, dokumentu un tīmekļa lapu tulkošana', 'Labi tiek galā ar latviešu locījumiem', 'Biznesa versijā — savi terminu glosāriji'],
    tips: ['Salīdzini ar DeepL vai Google, ja tulkojums šķiet neprecīzs', 'Speciālos terminus pārbaudi termini.gov.lv vai AkadTerm'] },
  { id: 'deepl', cat: 'Tulkošana un vieglā valoda', name: 'DeepL', url: 'https://www.deepl.com/translator', free: 'Bezmaksas ar limitiem',
    desc: 'Ļoti dabiski tulkojumi Eiropas valodām, arī latviešu ↔ angļu.',
    feats: ['Teksta un dokumentu (.docx, .pdf) tulkošana', 'Alternatīvi vārdi un formulējumi, uzspiežot uz vārda', 'Glosārijs terminu vienveidībai', 'DeepL Write — angļu teksta stila uzlabošana'],
    tips: ['Lieto <b>anotācijas tulkojumam angliski</b>, pēc tam pārbaudi Grammarly', 'Pārbaudi, vai termini iztulkoti vienādi visā tekstā'] },
  { id: 'gtranslate', cat: 'Tulkošana un vieglā valoda', name: 'Google Translate', url: 'https://translate.google.com/', free: 'Bezmaksas',
    desc: 'Vairāk nekā 100 valodu tulkošana, dokumenti, attēli un balss.',
    feats: ['Dokumentu tulkošana (.docx, .pdf, .pptx)', 'Tīmekļa lapu tulkošana Chrome pārlūkā', 'Teksta tulkošana no attēla vai grāmatas ar telefona kameru (Google Lens)', 'Vārdnīcas piemēri un izruna'],
    tips: ['Ātrai svešvalodas avota izpratnei; darbā citē oriģinālu, nevis tulkojumu', 'Retām valodām (piem., krievu, vācu avotiem) salīdzini ar citu tulkotāju'] },
  /* --- Terminoloģija --- */
  { id: 'termini', cat: 'Terminoloģija un vārdnīcas', name: 'termini.gov.lv', url: 'https://termini.gov.lv/', free: 'Bezmaksas',
    desc: 'Latvijas Nacionālais terminoloģijas portāls — apstiprinātie termini ar definīcijām un atbilsmēm citās valodās.',
    feats: ['LZA Terminoloģijas komisijas apstiprinātie termini', 'Termina definīcija, nozare, sinonīmi', 'Atbilsmes angļu, vācu, krievu u. c. valodās'],
    tips: ['<b>Pirms lieto terminu darbā, pārbaudi to šeit</b> — tieši par terminoloģiju recenzenti bieži izsaka aizrādījumus', 'Izvēlies vienu terminu un lieto to konsekventi visā darbā (panelī: Mans darbs → Terminoloģija)'] },
  { id: 'akadterm', cat: 'Terminoloģija un vārdnīcas', name: 'AkadTerm', url: 'https://www.akadterm.lv/', free: 'Bezmaksas',
    desc: 'Akadēmiskās terminoloģijas datubāze ar terminiem dažādās zinātņu nozarēs.',
    feats: ['Termini pa zinātņu nozarēm', 'Avots un apstiprināšanas informācija'],
    tips: ['Noder nozaru terminiem, kuru nav vispārējās vārdnīcās'] },
  { id: 'tezaurs', cat: 'Terminoloģija un vārdnīcas', name: 'Tēzaurs', url: 'https://tezaurs.lv/', free: 'Bezmaksas',
    desc: 'Lielākā latviešu valodas skaidrojošā vārdnīca.',
    feats: ['Vārdu nozīmes un lietojuma piemēri', 'Locīšana un formas', 'Sinonīmi'],
    tips: ['Ja vārda nozīme nav droša vai meklē sinonīmu, lai neatkārtotos', 'Vārdnīcu kā avotu darbā citē tikai tad, ja to pieļauj vadlīnijas'] },
  { id: 'iate', cat: 'Terminoloģija un vārdnīcas', name: 'IATE', url: 'https://iate.europa.eu/', free: 'Bezmaksas',
    desc: 'Eiropas Savienības daudzvalodu terminu datubāze ar latviešu atbilsmēm.',
    feats: ['Termini visās ES valodās', 'Uzticamības vērtējums un konteksts'],
    tips: ['Noder, tulkojot angļu valodas terminus no starptautiskiem rakstiem'] },
  /* --- Avoti --- */
  { id: 'zotero', cat: 'Avoti un literatūra', name: 'Zotero', url: 'https://www.zotero.org/', free: 'Bezmaksas',
    desc: 'Avotu pārvaldnieks: saglabā, kārto un citē avotus automātiski.',
    feats: ['Pārlūka paplašinājums saglabā rakstu ar vienu klikšķi', 'Word un Google Docs spraudnis ievieto atsauces un izveido avotu sarakstu', 'Tūkstošiem stilu, arī APA 7 un ISO 690', 'Sinhronizācija starp datoriem, PDF anotācijas'],
    tips: ['Ja izmanto Zotero, avotu sarakstu Word veido tas, bet šeit pārbaudi darbu (Mans darbs)', 'Pārbaudi automātiski ielādētos datus — īpaši autoru vārdus un latviešu burtus'] },
  { id: 'scholar', cat: 'Avoti un literatūra', name: 'Google Scholar', url: 'https://scholar.google.com/', free: 'Bezmaksas',
    desc: 'Zinātnisko rakstu meklētājs.',
    feats: ['Poga “Citēt” dod gatavu APA atsauci', '“Citējis” — jaunāki darbi par to pašu tēmu', 'Iestatījumos “Bibliotēkas saites” — piekļuve caur augstskolu'],
    tips: ['Kārto pēc gada, lai atrastu jaunākos pētījumus', 'Meklē arī angliski'] },
  { id: 'notebooklm', cat: 'Avoti un literatūra', name: 'NotebookLM', url: 'https://notebooklm.google.com/', free: 'Bezmaksas ar Google kontu',
    desc: 'Google rīks, kurā ieliec savus avotus (PDF, saites) un uzdod jautājumus — atbildes balstās tikai uz taviem avotiem.',
    feats: ['Atbildes ar atsaucēm uz konkrētu vietu tavā avotā', 'Avotu kopsavilkumi un salīdzinājumi', 'Audio pārskats par avotiem'],
    tips: ['Lielisks literatūras apskata sagatavošanai: ātri atrodi, kur avotā kas teikts', 'Citē oriģinālo avotu un lappusi, nevis NotebookLM'] },
  { id: 'unpaywall', cat: 'Avoti un literatūra', name: 'Unpaywall', url: 'https://unpaywall.org/', free: 'Bezmaksas',
    desc: 'Pārlūka paplašinājums, kas atrod likumīgu bezmaksas raksta PDF versiju.',
    feats: ['Zaļa ikona — ir bezmaksas pilnteksts', 'Darbojas uz žurnālu un datubāzu lapām'],
    tips: ['Pirms pērc rakstu, pārbaudi Unpaywall un augstskolas bibliotēku'] },
  { id: 'researchrabbit', cat: 'Avoti un literatūra', name: 'ResearchRabbit', url: 'https://www.researchrabbit.ai/', free: 'Bezmaksas',
    desc: 'Saistīto pētījumu karte: no viena raksta atrod līdzīgus, citējošos un autorus.',
    feats: ['Vizuāla rakstu saistību karte', 'Kolekcijas un jaunu rakstu brīdinājumi'],
    tips: ['Sāc ar 2–3 labākajiem rakstiem par savu tēmu'] },
  { id: 'consensus', cat: 'Avoti un literatūra', name: 'Consensus', url: 'https://consensus.app/', free: 'Bezmaksas ar limitiem',
    desc: 'AI meklētājs, kas atbild uz jautājumu, balstoties uz recenzētiem zinātniskiem rakstiem.',
    feats: ['Atbilde ar saitēm uz rakstiem', 'Rāda, cik pētījumu atbalsta apgalvojumu'],
    tips: ['Katru rakstu atver un pārbaudi pats, pirms citē'] },
  /* --- AI --- */
  { id: 'claude', cat: 'AI palīgi', name: 'Claude', url: 'https://claude.ai/', free: 'Bezmaksas ar limitiem',
    desc: 'AI asistents garu tekstu analīzei, kritiskai atgriezeniskajai saitei un paraugu veidošanai.',
    feats: ['Analizē garus dokumentus (visu darbu vienā reizē)', 'Kritiska recenzija pēc taviem kritērijiem', 'Struktūras, loģikas un argumentācijas pārbaude', 'Parauga vai plāna ģenerēšana kā piemērs'],
    tips: ['Lūdz: <b>“Esi kritisks recenzents”</b> — iegūsi konkrētus trūkumus, nevis uzslavas (sk. gatavās uzvednes zemāk)', 'Paraugu izmanto kā piemēru struktūrai — darbu raksti pats', 'Neaugšupielādē pētījuma dalībnieku personas datus'] },
  { id: 'chatgpt', cat: 'AI palīgi', name: 'ChatGPT', url: 'https://chatgpt.com/', free: 'Bezmaksas ar limitiem',
    desc: 'AI asistents ar meklēšanu tīmeklī — noder avotu atrašanai par tēmu.',
    feats: ['Meklē avotus tīmeklī un dod saites', 'Skaidro jēdzienus un teorijas', 'Palīdz izveidot meklēšanas atslēgvārdus'],
    tips: ['<b>Katru saiti un avotu pārbaudi</b> — AI mēdz izdomāt neeksistējošus rakstus un DOI', 'No saitēm <b>izdzēs <code>utm_source=chatgpt.com</code></b> — to dara “Saišu tīrītājs” šajā lapā', 'Pārbaudi, vai lapa joprojām ielādējas pēc parametra noņemšanas'] },
  { id: 'grok', cat: 'AI palīgi', name: 'Grok', url: 'https://grok.com/', free: 'Bezmaksas ar limitiem',
    desc: 'xAI asistents ar tīmekļa un X meklēšanu — ātri atrod jaunāko informāciju un avotus par tēmu.',
    feats: ['Meklēšana tīmeklī un X ierakstos ar saitēm', 'Garu tekstu un failu analīze', '“Think” režīms sarežģītākiem uzdevumiem', 'API atslēgu (console.x.ai) var pieslēgt WriteVibe (Iestatījumi → AI)'],
    tips: ['Izmanto avotu meklēšanai un jaunāko pētījumu atrašanai — katru saiti atver un pārbaudi', 'Uzvednes no Uzvedņu bibliotēkas der arī Grok'] },
  { id: 'gemini', cat: 'AI palīgi', name: 'Gemini', url: 'https://gemini.google.com/', free: 'Bezmaksas ar Google kontu',
    desc: 'Google AI asistents, saistīts ar tavu Google kontu, Docs un Drive.',
    feats: ['Darbs ar Google Docs un Drive failiem', 'Garu dokumentu analīze', 'Iespēja iegūt API atslēgu un pieslēgt panelim (Iestatījumi → AI)'],
    tips: ['Ar to pašu Google kontu vari izveidot bezmaksas atslēgu Google AI Studio un pieslēgt WriteVibe'] },
  /* --- Rakstīšana --- */
  { id: 'word', cat: 'Rakstīšana un noformēšana', name: 'Microsoft Word', url: 'https://www.office.com/', free: 'Bieži bezmaksas caur augstskolu',
    desc: 'Galvenais rīks darba rakstīšanai un noformēšanai.',
    feats: ['Stili “Virsraksts 1–3” — automātisks saturs un pareiza nodaļu atpazīšana WriteVibe', 'Atsauces → Paraksti tabulām un attēliem ar automātisku numerāciju', 'Ielīmēt kā tekstu: <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd> (noņem svešu formatējumu)', 'Pārskatīšana → Izsekot izmaiņas, darbam ar vadītāju'],
    tips: ['Nodaļu virsrakstiem lieto stilus, nevis tikai treknrakstu', 'Saturu atjauno pirms iesniegšanas (labais klikšķis → Atjaunināt lauku)'] },
  { id: 'gdocs', cat: 'Rakstīšana un noformēšana', name: 'Google Docs', url: 'https://docs.google.com/', free: 'Bezmaksas',
    desc: 'Rakstīšana tiešsaistē, kopīga rediģēšana ar vadītāju.',
    feats: ['Komentāri un ieteikumu režīms', 'Versiju vēsture', 'Lejupielāde kā .docx vai PDF ielikšanai WriteVibe'],
    tips: ['Ieliekot darbu WriteVibe: Fails → Lejupielādēt → Microsoft Word (.docx)'] },
  { id: 'overleaf', cat: 'Rakstīšana un noformēšana', name: 'Overleaf (LaTeX)', url: 'https://www.overleaf.com/', free: 'Bezmaksas',
    desc: 'LaTeX redaktors tiešsaistē — standarts inženierzinātnēs, IT, matemātikā un fizikā.',
    feats: ['Formulas, automātiska numerācija un atsauces', 'Augstskolu veidnes', 'Kopīga rediģēšana'],
    tips: ['WriteVibe ieliec gatavo PDF'] },
];
const AI_PROMPTS = [
  ['Kritisks recenzents', 'Tu esi kritisks recenzents [bakalaura/maģistra] darbiem [nozarē]. Novērtē pievienoto darbu (vai nodaļu) pēc kritērijiem: mērķa un uzdevumu atbilstība secinājumiem, metodoloģijas pamatotība, literatūras apskata kvalitāte un aktualitāte, terminoloģijas precizitāte un konsekvence, argumentācijas loģika, noformējums. Katram kritērijam norādi konkrētas vietas (nodaļa, rindkopa), kas jāuzlabo, un kāpēc. Neuzslavē — koncentrējies uz trūkumiem. Beigās uzraksti 5 jautājumus, ko recenzents varētu uzdot aizstāvēšanā.'],
  ['Terminoloģijas pārbaude', 'Izanalizē pievienoto tekstu un atrodi: 1) terminus, kas lietoti nekonsekventi (viens jēdziens — dažādi vārdi), 2) terminus bez definīcijas pirmajā lietojumā, 3) sarunvalodas vārdus vai anglicismus, ko akadēmiskā tekstā aizstāt ar latviešu terminu. Katram gadījumam norādi vietu un ieteikumu. Ieteikumus pārbaudīšu termini.gov.lv.'],
  ['Struktūras paraugs', 'Izveido [bakalaura/maģistra] darba struktūras paraugu tēmai “[tēma]” [nozarē]: nodaļu un apakšnodaļu nosaukumi, katras daļas mērķis un aptuvenais apjoms lappusēs, kā arī pētījuma mērķa, uzdevumu un hipotēzes piemērs. Tas būs tikai paraugs, ko pielāgošu pats.'],
  ['Mērķis ↔ secinājumi', 'Salīdzini darba mērķi, uzdevumus un hipotēzi ar secinājumiem. Vai katram uzdevumam ir secinājums? Vai secinājumi izriet no rezultātiem? Vai hipotēze ir pārbaudīta? Norādi neatbilstības.'],
];

/* --- Saišu tīrītājs --- */
const TRACK_PARAMS = /^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|mc_cid|mc_eid|_hsenc|_hsmi|igshid|ref_src|yclid|oly_[a-z_]+|vero_[a-z_]+|spm)$/i;
function cleanUrl(u) {
  try {
    const url = new URL(u); let changed = false;
    [...url.searchParams.keys()].forEach(k => { if (TRACK_PARAMS.test(k)) { url.searchParams.delete(k); changed = true; } });
    if (url.hash && /utm_|chatgpt/i.test(url.hash)) { url.hash = ''; changed = true; }
    let out = url.toString(); if (!url.search) out = out.replace('?#', '#').replace(/\?$/, '');
    return { out, changed };
  } catch (e) { return { out: u, changed: false }; }
}
function cleanLinksIn(text) {
  const found = [];
  const res = text.replace(/https?:\/\/[^\s<>"'”“)\]]+/g, m => {
    const tail = (m.match(/[.,;:]+$/) || [''])[0], core = tail ? m.slice(0, -tail.length) : m;
    const r = cleanUrl(core); if (r.changed) found.push([core, r.out]); return r.out + tail;
  });
  return { text: res, found };
}
/* --- Formatējuma tīrītājs (“Notepad” metode) --- */
function cleanFormatting(t, o) {
  if (o.invisible) t = t.replace(/[​-‍⁠﻿­]/g, '').replace(/[   ]/g, ' ');
  if (o.markdown) t = t.replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1').replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|[.,;:!?]|$)/g, '$1$2').replace(/`([^`]+)`/g, '$1').replace(/^\s*>\s?/gm, '').replace(/^\s*[-*_]{3,}\s*$/gm, '').replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)');
  if (o.bullets) t = t.replace(/^\s*(?:[-*•▪◦●]|\d+[.)])\s+/gm, '');
  if (o.dashes) t = t.replace(/\s*—\s*/g, ' – ').replace(/ - /g, ' – ');
  if (o.quotes) t = t.replace(/"([^"\n]+)"/g, '„$1”').replace(/“([^”\n]+)”/g, '„$1”');
  if (o.lines) t = t.replace(/([^\n])\n(?!\n)(?=[^\n])/g, '$1 ');
  if (o.spaces) t = t.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/ +([,.;:!?])/g, '$1');
  return t.trim();
}

PAGES.riki = {
  render() {
    const hidden = new Set(S.toolsHidden || []), all = TOOLS.concat((S.toolsCustom || []).map(t => ({ ...t, custom: true })));
    const q = norm(S.toolQuery || ''), cat = S.toolCat || '';
    const list = all.filter(t => !hidden.has(t.id) && (!cat || t.cat === cat) && (!q || norm(t.name + ' ' + t.desc + ' ' + (t.feats || []).join(' ')).includes(q)));
    const fo = S.cleanOpts || { invisible: true, markdown: true, bullets: false, dashes: true, quotes: false, lines: false, spaces: true };
    return `
    <div class="page-head"><div><h1>Rīki</h1><p>Noderīgi palīgrīki darba izstrādei un divi iebūvēti tīrītāji</p></div>
      <div class="head-actions"><button class="btn primary" data-act="toolNew">${ico('plus')} Pievienot savu rīku</button></div></div>
    ${hint('riki', 'Kā izmantot rīkus godīgi un gudri', `<ul><li>Rīki palīdz <b>saprast, pārbaudīt un uzlabot</b> tavu tekstu. Darbu raksti pats — daudzās augstskolās AI ģenerēta teksta iesniegšana kā sava ir akadēmiskā godīguma pārkāpums. <b>Iepazīsties ar savas augstskolas AI noteikumiem.</b></li>
      <li>Visu, ko dod AI vai tulkotājs, <b>pārbaudi</b>: faktus, avotus, terminus un nozīmi.</li>
      <li>Neaugšupielādē ārējos rīkos pētījuma dalībnieku personas datus.</li>
      <li>Rīku sarakstu vari papildināt ar saviem vai paslēpt nevajadzīgos.</li></ul>`)}
    <div class="grid cols-2" style="margin-bottom:18px">
      <section class="card">
        <div class="card-head"><h2>${ico('link')} Saišu tīrītājs</h2><span class="muted small">noņem utm_source=chatgpt.com u. c.</span></div>
        <textarea id="lc-in" rows="5" placeholder="Ielīmē saites vai tekstu ar saitēm, piem.: https://example.com/raksts?utm_source=chatgpt.com"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn primary sm" data-act="linkClean">${ico('refresh')} Notīrīt</button><button class="btn sm" data-act="linkCleanSources" title="Notīrīt saites visos Avotu bibliotēkas ierakstos">Notīrīt avotu bibliotēkā</button><span class="spacer"></span><span class="help">Noņem izsekošanas parametrus un atlikušo “?” vai “&”.</span></div>
        <div id="lc-out"></div>
      </section>
      <section class="card">
        <div class="card-head"><h2>${ico('file')} Formatējuma tīrītājs</h2><span class="muted small">“Notepad” metode</span></div>
        <textarea id="fc-in" rows="5" placeholder="Ielīmē tekstu (piem., no AI vai tīmekļa lapas), lai noņemtu slēpto formatējumu, ** zvaigznītes, # virsrakstus u. c."></textarea>
        <div class="fc-opts">${[['invisible', 'Neredzamās rakstzīmes'], ['markdown', 'Markdown (**, #, `)'], ['spaces', 'Liekās atstarpes'], ['dashes', 'Domuzīmes “—” → “–”'], ['quotes', 'Pēdiņas → „…”'], ['bullets', 'Saraksta zīmes'], ['lines', 'Apvienot pārnestas rindas']].map(([k, l]) => `<label class="row nowrap small"><input type="checkbox" data-cleanopt="${k}" ${fo[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
        <div class="row" style="margin-top:8px"><button class="btn primary sm" data-act="fmtClean">${ico('refresh')} Notīrīt un kopēt</button><span class="help">Nokopē tīru tekstu — ielīmē Word ar <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>V</kbd>.</span></div>
        <div id="fc-out"></div>
      </section>
    </div>
    <div class="card" style="margin-bottom:14px"><div class="row">
      <input id="tool-q" placeholder="Meklēt rīku…" value="${esc(S.toolQuery || '')}" style="flex:1;min-width:200px">
      <div class="seg">${[['', 'Visi'], ...TOOL_CATS.map(c => [c, c.split(' ')[0]])].map(([k, l]) => `<button class="${cat === k ? 'on' : ''}" data-act="toolCat" data-k="${esc(k)}" title="${esc(k || 'Visi')}">${esc(l)}</button>`).join('')}</div>
      ${hidden.size ? `<button class="btn sm ghost" data-act="toolUnhide">Rādīt paslēptos (${hidden.size})</button>` : ''}</div></div>
    ${TOOL_CATS.concat([...new Set(list.map(t => t.cat))].filter(c => !TOOL_CATS.includes(c))).filter(c => list.some(t => t.cat === c)).map(c => `<h3 class="tool-cat">${esc(c)}</h3>
      <div class="grid cols-2">${list.filter(t => t.cat === c).map(toolCard).join('')}</div>
      ${c === 'AI palīgi' ? promptLibraryHTML() : ''}`).join('') || empty('Nekas netika atrasts.')}`;
  },
  mount() {
    const q = $('#tool-q'); if (q) q.addEventListener('input', debounce(() => { S.toolQuery = q.value; save(); refresh(); const n = $('#tool-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300));
    $$('[data-cleanopt]').forEach(c => c.addEventListener('change', () => { S.cleanOpts = Object.fromEntries($$('[data-cleanopt]').map(x => [x.dataset.cleanopt, x.checked])); save(); }));
  },
};
function toolCard(t) {
  return `<section class="card tool">
    <div class="row nowrap" style="align-items:flex-start"><div style="flex:1;min-width:0"><b class="tool-name">${esc(t.name)}</b>${t.free ? `<span class="chip" style="margin-left:6px">${esc(t.free)}</span>` : ''}<p class="small muted" style="margin-top:4px">${esc(t.desc || '')}</p></div>
      <div class="row nowrap" style="gap:2px">${t.custom ? `<button class="btn sm ghost icon danger" data-act="toolDel" data-id="${t.id}" title="Dzēst">${ico('trash')}</button>` : `<button class="btn sm ghost icon" data-act="toolHide" data-id="${t.id}" title="Paslēpt">${ico('x')}</button>`}</div></div>
    ${t.feats?.length ? `<div class="tool-sec">Iespējas</div><ul class="tool-list">${t.feats.map(f => `<li>${f}</li>`).join('')}</ul>` : ''}
    ${t.tips?.length ? `<div class="tool-sec">Kā izmantot darbā</div><ul class="tool-list tips">${t.tips.map(f => `<li>${f}</li>`).join('')}</ul>` : ''}
    <div class="row" style="margin-top:auto;padding-top:10px"><a class="btn sm primary" href="${esc(t.url)}" target="_blank" rel="noopener" data-act="toolOpen" data-id="${t.id}">${ico('ext')} Atvērt</a>${t.id === 'chatgpt' ? `<button class="btn sm" data-act="scrollTo" data-target="lc-in">Saišu tīrītājs</button>` : ''}${t.id === 'termini' ? `<button class="btn sm" data-go="darbs" data-focus="Mani termini">Terminoloģija manā darbā</button>` : ''}${t.id === 'gemini' ? `<button class="btn sm" data-go="iestatijumi" data-focus="AI palīgs">Pieslēgt AI</button>` : ''}</div>
  </section>`;
}
function promptsCard() {
  return `<section class="card" style="margin-top:16px"><div class="card-head"><h2>${ico('copy')} Gatavas uzvednes (prompts) AI palīgiem</h2><span class="muted small">aizstāj [iekavās] un kopē</span></div>
    <div class="grid cols-2">${AI_PROMPTS.map(([n, p]) => `<div class="prompt"><div class="row nowrap"><b style="flex:1">${esc(n)}</b><button class="btn sm" data-act="copyPlain" data-text="${esc(p)}">${ico('copy')} Kopēt</button></div><p class="small muted">${esc(p)}</p></div>`).join('')}</div></section>`;
}
Object.assign(ACT_EXTRA, {
  linkClean() {
    const r = cleanLinksIn($('#lc-in').value); $('#lc-in').value = r.text;
    $('#lc-out').innerHTML = r.found.length ? `<div class="stack" style="gap:6px;margin-top:10px"><span class="chip ok" style="align-self:flex-start">Notīrītas ${r.found.length} saites</span>${r.found.map(([a, b]) => `<div class="lc-row"><div class="small" style="min-width:0;overflow-wrap:anywhere"><s class="muted">${esc(a)}</s><br><b>${esc(b)}</b></div><a class="btn sm" href="${esc(b)}" target="_blank" rel="noopener">Pārbaudīt</a></div>`).join('')}<button class="btn sm" data-act="copyPlain" data-text="${esc(r.text)}" style="align-self:flex-start">${ico('copy')} Kopēt rezultātu</button><p class="help">Atver katru saiti un pārliecinies, ka lapa ielādējas pareizi un ir īstais avots.</p></div>` : '<p class="help" style="margin-top:8px">Izsekošanas parametri netika atrasti.</p>';
    track('tool_linkclean', { n: r.found.length });
  },
  linkCleanSources() {
    let n = 0; S.sources.forEach(s => { if (s.url) { const r = cleanUrl(s.url.trim()); if (r.changed) { s.url = r.out; n++; } } });
    if (n) save(); toast(n ? `Notīrītas ${n} saites avotu bibliotēkā` : 'Avotu bibliotēkā izsekošanas parametru nav');
  },
  fmtClean() {
    const o = Object.fromEntries($$('[data-cleanopt]').map(x => [x.dataset.cleanopt, x.checked])), src = $('#fc-in').value;
    if (!src.trim()) return $('#fc-in').focus();
    const out = cleanFormatting(src, o); $('#fc-in').value = out;
    navigator.clipboard?.writeText(out).then(() => toast('Tīrs teksts nokopēts'), () => toast('Notīrīts — nokopē manuāli'));
    $('#fc-out').innerHTML = `<p class="help" style="margin-top:8px">Rakstzīmes: ${nf(src.length)} → ${nf(out.length)}. Tas noņem tikai formatējumu — teksta saturu un stilu pārskati pats.</p>`;
    track('tool_fmtclean');
  },
  toolCat(el) { S.toolCat = el.dataset.k; save(); refresh(); },
  toolHide(el) { S.toolsHidden = [...new Set([...(S.toolsHidden || []), el.dataset.id])]; save(); refresh(); },
  toolUnhide() { S.toolsHidden = []; save(); refresh(); },
  toolDel(el) { S.toolsCustom = (S.toolsCustom || []).filter(t => t.id !== el.dataset.id); save(); refresh(); },
  toolOpen(el) { track('tool_open', { tool: el.dataset.id }); },
  scrollTo(el) { const t = document.getElementById(el.dataset.target); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.focus(); } },
  toolNew() {
    openModal({ narrow: true, title: 'Pievienot savu rīku', body: `<div class="form-grid" style="grid-template-columns:1fr">
      <label class="f">Nosaukums<input id="tn-name" placeholder="Piem., Augstskolas e-studijas"></label>
      <label class="f">Saite<input id="tn-url" placeholder="https://"></label>
      <label class="f">Kategorija<select id="tn-cat">${TOOL_CATS.map(c => `<option>${c}</option>`).join('')}<option>Mani rīki</option></select></label>
      <label class="f">Apraksts<textarea id="tn-desc" rows="2" placeholder="Kam noder"></textarea></label>
      <label class="f">Padomi (katrs savā rindā)<textarea id="tn-tips" rows="3"></textarea></label></div>`,
      foot: `<button class="btn" data-act="closeModal">Atcelt</button><button class="btn primary" data-act="toolSave">${ico('save')} Saglabāt</button>` });
  },
  toolSave() {
    const name = $('#tn-name').value.trim(), url = $('#tn-url').value.trim();
    if (!name || !/^https?:\/\//.test(url)) return toast('Vajag nosaukumu un saiti (https://…)', 'err');
    S.toolsCustom = [...(S.toolsCustom || []), { id: uid(), name, url, cat: $('#tn-cat').value, desc: $('#tn-desc').value.trim(), tips: $('#tn-tips').value.split('\n').map(x => x.trim()).filter(Boolean).map(esc) }];
    save(); closeModal(); refresh(); toast('Rīks pievienots');
  },
});
