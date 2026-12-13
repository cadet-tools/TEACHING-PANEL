/* =========================================================
   PROFILI: darba veidi, zinātņu nozares, struktūras paraugi,
   mana augstskola (īsceļi)
   ========================================================= */
const WORK_TYPES = {
  kursa: { name: 'Kursa darbs', pages: '15–25', words: 6000, sources: 15, note: 'Mazāks pētījums vai literatūras analīze; bieži bez empīriskās daļas.' },
  bakalaura: { name: 'Bakalaura darbs', pages: '35–60', words: 14000, sources: 40, note: 'Patstāvīgs pētījums ar teorētisko un empīrisko daļu.' },
  diplom: { name: 'Diplomdarbs (profesionālais)', pages: '40–60', words: 13000, sources: 30, note: 'Profesionālās kvalifikācijas darbs: praktisks risinājums vai produkts ar pamatojumu.' },
  magistra: { name: 'Maģistra darbs', pages: '60–90', words: 22000, sources: 60, note: 'Padziļināts pētījums ar oriģinālu ieguldījumu, plašāku metodoloģiju un diskusiju.' },
  promocijas: { name: 'Promocijas darbs', pages: '150+', words: 50000, sources: 150, note: 'Zinātnisks pētījums ar publikācijām; vadlīnijas nosaka doktorantūras skola.' },
};
const PROFILES = [
  { id: 'ped', name: 'Pedagoģija, izglītība un sports', style: 'apa',
    intro: ['Aktualitāte', 'Pētījuma objekts un priekšmets', 'Mērķis', 'Uzdevumi (3–5)', 'Hipotēze vai pētījuma jautājumi', 'Pētījuma metodes', 'Pētījuma bāze (skola, klase, dalībnieki)', 'Darba struktūra'],
    parts: [['Ievads', 6, 'Pamato tēmas nozīmi praksē un zinātnē, formulē mērķi, uzdevumus, hipotēzi un metodes.'], ['1. Teorētiskais pamatojums', 35, 'Jēdzieni ar definīcijām un atsaucēm, vecumposma īpatnības, standarta/programmas prasības, līdzšinējie pētījumi.'], ['2. Pētījuma organizācija un metodes', 12, 'Dalībnieki, posmi, instrumenti (anketa, novērošanas protokols, testi), datu apstrāde, ētika.'], ['3. Rezultāti un to analīze', 35, 'Eksperimenta/aprobācijas rezultāti tabulās un attēlos, interpretācija, salīdzinājums ar teoriju.'], ['Secinājumi', 6, 'Pa vienam secinājumam katram uzdevumam un atbilde par hipotēzi.'], ['Priekšlikumi', 3, 'Konkrēti ieteikumi skolotājiem, skolām, turpmākiem pētījumiem.']],
    methods: ['Zinātniskās literatūras un normatīvo dokumentu analīze', 'Pedagoģiskā novērošana', 'Pedagoģiskais eksperiments (konstatējošais, veidojošais)', 'Anketēšana, intervija', 'Testēšana (fiziskās sagatavotības testi)', 'Eksperta vērtējums', 'Matemātiskā statistika'],
    keys: [/teorēt/i, /metod|organizāc/i, /rezultāt|analīz|aprobāc|eksperiment/i],
    tips: ['Terminus (prasme, iemaņa, spējas, kompetence) definē ar atsauci un lieto konsekventi', 'Saisti ar pamatizglītības standartu un Skola2030 sasniedzamajiem rezultātiem', 'Bērnu dalībai vajag vecāku piekrišanu un, ja prasa, ētikas komitejas atzinumu'] },
  { id: 'soc', name: 'Sociālās zinātnes (psiholoģija, socioloģija, komunikācija)', style: 'apa',
    intro: ['Problēma un aktualitāte', 'Pētījuma mērķis', 'Pētījuma jautājumi un/vai hipotēzes', 'Teorētiskā pieeja', 'Metode īsumā'],
    parts: [['Ievads', 6, 'Problēmas formulējums, mērķis, pētījuma jautājumi/hipotēzes.'], ['Literatūras apskats', 30, 'Teorijas un jaunākie pētījumi; pētījuma jautājumu pamatojums.'], ['Metode', 15, 'Dalībnieki (izlase), instrumenti (validitāte, ticamība), procedūra, datu analīze, ētika.'], ['Rezultāti', 25, 'Aprakstošā un secinošā statistika vai kvalitatīvās analīzes tēmas.'], ['Diskusija', 18, 'Rezultātu interpretācija, salīdzinājums ar citiem pētījumiem, ierobežojumi.'], ['Secinājumi', 6, 'Atbildes uz pētījuma jautājumiem.']],
    methods: ['Aptauja (anketa)', 'Daļēji strukturēta intervija', 'Fokusgrupa', 'Kontentanalīze', 'Korelācijas/regresijas analīze', 'Tematiskā analīze'],
    keys: [/literatūr|teorēt/i, /metod/i, /rezultāt/i, /diskusij/i],
    tips: ['Raksturo izlasi (skaits, vecums, dzimums) un instrumentu ticamību (piem., Kronbaha alfa)', 'Rezultātus un interpretāciju nodali: Rezultāti — fakti, Diskusija — skaidrojums', 'Ierobežojumus raksti godīgi Diskusijā'] },
  { id: 'med', name: 'Veselības un medicīnas zinātnes', style: 'apa',
    intro: ['Problēmas klīniskā/sabiedrības nozīme', 'Mērķis', 'Uzdevumi vai hipotēze', 'Pētījuma veids'],
    parts: [['Ievads', 7, 'Problēmas nozīme, mērķis, hipotēze.'], ['Literatūras apskats', 28, 'Patoģenēze/fizioloģija, esošās vadlīnijas, pētījumu rezultāti.'], ['Materiāli un metodes', 18, 'Pētījuma dizains, iekļaušanas/izslēgšanas kritēriji, mērījumi, statistika, ētikas komitejas atļauja.'], ['Rezultāti', 22, 'Tabulas un attēli ar statistisko nozīmīgumu.'], ['Diskusija', 18, 'Salīdzinājums ar citiem pētījumiem, klīniskā nozīme, ierobežojumi.'], ['Secinājumi', 7, 'Īsi, izriet no rezultātiem.']],
    methods: ['Šķērsgriezuma pētījums', 'Kohortas / gadījuma-kontroles pētījums', 'Randomizēts kontrolēts pētījums', 'Sistemātisks literatūras apskats', 'Aptauja', 'Statistiskā analīze (p, TI)'],
    keys: [/literatūr/i, /materiāl|metod/i, /rezultāt/i, /diskusij/i],
    tips: ['Daudzas medicīnas programmas lieto Vancouver (numurētas) atsauces — pārbaudi vadlīnijās', 'Ētikas komitejas atzinums parasti ir obligāts', 'Lieto starptautiskus terminus un latviskos medicīnas terminus no termini.gov.lv'] },
  { id: 'eko', name: 'Ekonomika, vadība un uzņēmējdarbība', style: 'apa',
    intro: ['Aktualitāte', 'Pētījuma objekts un priekšmets', 'Mērķis', 'Uzdevumi', 'Hipotēze vai pētījuma jautājumi', 'Metodes', 'Informācijas avoti (uzņēmuma dati, statistika)'],
    parts: [['Ievads', 5, 'Aktualitāte, mērķis, uzdevumi, metodes, ierobežojumi.'], ['1. Teorētiskie aspekti', 25, 'Jēdzieni, modeļi, metodes, iepriekšējie pētījumi.'], ['2. Situācijas analīze', 35, 'Nozares/uzņēmuma analīze: finanšu rādītāji, SVID/PEST, aptaujas, ekspertu intervijas.'], ['3. Risinājumi un priekšlikumi', 25, 'Konkrēti priekšlikumi ar ekonomisko pamatojumu un ieviešanas plānu.'], ['Secinājumi un priekšlikumi', 10, 'Numurēti secinājumi un tiem atbilstoši priekšlikumi ar adresātu.']],
    methods: ['Finanšu analīze (rādītāji, horizontālā/vertikālā)', 'SVID, PEST(LE) analīze', 'Ekspertu intervijas', 'Aptauja', 'Statistikas datu analīze', 'Salīdzinošā analīze'],
    keys: [/teorēt/i, /analīz/i, /priekšlikum|risinājum/i],
    tips: ['Priekšlikumiem norādi adresātu (uzņēmums, ministrija) un izpildes iespējas', 'Datus no Oficiālās statistikas portāla citē ar tabulas kodu', 'Dažas programmas lieto zemsvītras atsauces — pārbaudi vadlīnijās'] },
  { id: 'it', name: 'Inženierzinātnes un IT', style: 'iso',
    intro: ['Problēmas apraksts', 'Mērķis', 'Uzdevumi', 'Izmantotās tehnoloģijas un metodes'],
    parts: [['Ievads', 5, 'Problēma, mērķis, uzdevumi.'], ['1. Problēmas un esošo risinājumu analīze', 20, 'Līdzīgi risinājumi, to trūkumi, tehnoloģiju izvēle.'], ['2. Prasību specifikācija', 15, 'Funkcionālās un nefunkcionālās prasības, lietošanas gadījumi.'], ['3. Projektējums', 20, 'Arhitektūra, datu modelis, saskarnes, diagrammas.'], ['4. Realizācija', 20, 'Galvenās realizācijas detaļas, algoritmi.'], ['5. Testēšana un novērtējums', 12, 'Testu plāns, rezultāti, veiktspēja, lietojamība.'], ['Secinājumi', 8, 'Sasniegtais, ierobežojumi, turpmākā attīstība.']],
    methods: ['Prasību analīze', 'Prototipēšana', 'Modelēšana (UML)', 'Eksperimentāla testēšana', 'Veiktspējas mērījumi', 'Lietojamības testēšana'],
    keys: [/analīz/i, /prasīb|specifik/i, /projekt|arhitekt/i, /realiz|izstrād/i, /test/i],
    tips: ['Bieži lieto IEEE (numurētas) atsauces vai ISO 690', 'Kodu liec pielikumā vai repozitorijā ar saiti', 'Termini: termini.gov.lv IT nozare'] },
  { id: 'jur', name: 'Tiesību zinātne', style: 'iso',
    intro: ['Aktualitāte', 'Pētījuma priekšmets', 'Mērķis', 'Uzdevumi', 'Pētījuma jautājums vai tēze', 'Interpretācijas un pētniecības metodes', 'Avoti (normatīvie akti, tiesu prakse, doktrīna)'],
    parts: [['Ievads', 6, 'Problēma, mērķis, uzdevumi, metodes, avoti.'], ['1. nodaļa: tiesību institūta jēdziens un vēsturiskā attīstība', 25, 'Doktrīna, normatīvais regulējums.'], ['2. nodaļa: regulējuma analīze', 30, 'Normu interpretācija, salīdzinājums ar citām valstīm.'], ['3. nodaļa: tiesu prakse un problēmas', 30, 'Judikatūras analīze, problēmu risinājumi.'], ['Secinājumi un priekšlikumi', 9, 'Tēzes un konkrēti grozījumu priekšlikumi.']],
    methods: ['Gramatiskā interpretācija', 'Sistēmiskā interpretācija', 'Teleoloģiskā interpretācija', 'Vēsturiskā interpretācija', 'Salīdzinošā metode', 'Analītiskā metode'],
    keys: [/regulējum|tiesību|norm/i, /prakse|judikat/i],
    tips: ['Parasti lieto zemsvītras atsauces; normatīvos aktus citē ar pilnu nosaukumu un redakciju', 'Tiesu nolēmumiem norādi lietas numuru un datumu', 'Pārbaudi spēkā esošo redakciju likumi.lv'] },
  { id: 'hum', name: 'Humanitārās zinātnes (valodniecība, vēsture, literatūra)', style: 'iso',
    intro: ['Aktualitāte', 'Pētījuma objekts un materiāls', 'Mērķis', 'Uzdevumi', 'Pētījuma jautājums', 'Metodes', 'Historiogrāfija vai pētījumu apskats'],
    parts: [['Ievads', 7, 'Tēma, materiāls, mērķis, uzdevumi, metodes, historiogrāfija.'], ['1. Teorētiskie un metodoloģiskie aspekti', 25, 'Jēdzieni, pieejas, iepriekšējie pētījumi.'], ['2.–3. Materiāla analīze', 55, 'Avotu/teksta analīze ar piemēriem un citātiem.'], ['Nobeigums', 8, 'Galvenās atziņas un turpmākās izpētes virzieni.'], ['Avoti un literatūra', 5, 'Bieži atsevišķi: avoti (materiāls) un literatūra (pētījumi).']],
    methods: ['Kontekstuālā analīze', 'Diskursa analīze', 'Salīdzinošā metode', 'Avotu kritika', 'Korpuslingvistika', 'Kvalitatīvā teksta analīze'],
    keys: [/teorēt|metodolo/i, /analīz/i, /nobeigum|secinājum/i],
    tips: ['Citātiem norādi lappusi', 'Avotu sarakstu bieži dala: avoti un literatūra', 'Pārbaudi, vai fakultāte prasa zemsvītras atsauces'] },
  { id: 'nat', name: 'Dabaszinātnes un vides zinātne', style: 'apa',
    intro: ['Problēma', 'Mērķis', 'Uzdevumi', 'Hipotēze'],
    parts: [['Ievads', 6, 'Problēma, mērķis, hipotēze.'], ['Literatūras apskats', 25, 'Teorētiskais fons un līdzšinējie pētījumi.'], ['Materiāli un metodes', 18, 'Pētījuma vieta, paraugi, iekārtas, metodikas, statistika.'], ['Rezultāti', 25, 'Mērījumi, tabulas, grafiki, statistika.'], ['Diskusija', 18, 'Interpretācija, salīdzinājums, kļūdu avoti.'], ['Secinājumi', 8, 'Īsi, izriet no rezultātiem.']],
    methods: ['Lauka pētījums', 'Laboratorijas eksperiments', 'Paraugu analīze', 'Modelēšana', 'Statistiskā analīze', 'ĢIS analīze'],
    keys: [/literatūr/i, /materiāl|metod/i, /rezultāt/i, /diskusij/i],
    tips: ['Metodes apraksti tā, lai pētījumu varētu atkārtot', 'Mērvienības SI sistēmā', 'Attēliem un tabulām — skaidri paraksti un atsauces tekstā'] },
  { id: 'rek', name: 'Tūrisms, rekreācija un sporta vadība', style: 'apa',
    intro: ['Aktualitāte', 'Objekts un priekšmets', 'Mērķis', 'Uzdevumi', 'Pētījuma jautājums vai hipotēze', 'Metodes', 'Pētījuma teritorija/bāze'],
    parts: [['Ievads', 6, 'Aktualitāte, mērķis, uzdevumi, metodes.'], ['1. Teorētiskais pamatojums', 30, 'Rekreācijas/tūrisma jēdzieni, resursu teorijas, tendences.'], ['2. Pētījuma metodoloģija', 12, 'Izvērtēšanas kritēriji, apsekošana, aptauja, intervijas.'], ['3. Resursu izvērtējums / produkta izstrāde', 35, 'Teritorijas vai pakalpojuma analīze, produkta vai pasākuma plāns, aprobācija.'], ['Secinājumi un priekšlikumi', 10, 'Atbildes uz uzdevumiem, ieteikumi īstenotājiem.']],
    methods: ['Teritorijas apsekošana', 'Resursu izvērtēšana pēc kritērijiem', 'Aptauja', 'Ekspertu intervija', 'SVID analīze', 'Aprobācija (pasākums)'],
    keys: [/teorēt/i, /metodolo|metod/i, /izvērtēj|izstrād|aprobāc|analīz/i],
    tips: ['Kritēriju vērtēšanas skalu pamato ar literatūru', 'Fotogrāfijas un kartes — ar avotu un datumu', 'Aizsargājamām teritorijām pārbaudi noteikumus (Dabas datu pārvaldības sistēma)'] },
];
const SCHOOLS = [
  { id: 'rsu', name: 'Rīgas Stradiņa universitāte (RSU, arī LSPA)', links: [['Mājaslapa', 'https://www.rsu.lv/'], ['E-studijas', 'https://estudijas.rsu.lv/'], ['Bibliotēka', 'https://www.rsu.lv/biblioteka']] },
  { id: 'lu', name: 'Latvijas Universitāte (LU)', links: [['Mājaslapa', 'https://www.lu.lv/'], ['E-studijas', 'https://estudijas.lu.lv/'], ['Bibliotēka', 'https://www.lu.lv/biblioteka/']] },
  { id: 'rtu', name: 'Rīgas Tehniskā universitāte (RTU)', links: [['Mājaslapa', 'https://www.rtu.lv/'], ['ORTUS', 'https://ortus.rtu.lv/'], ['Bibliotēka', 'https://biblioteka.rtu.lv/']] },
  { id: 'lbtu', name: 'Latvijas Biozinātņu un tehnoloģiju universitāte (LBTU)', links: [['Mājaslapa', 'https://www.lbtu.lv/']] },
  { id: 'du', name: 'Daugavpils Universitāte (DU)', links: [['Mājaslapa', 'https://du.lv/']] },
  { id: 'liepu', name: 'Liepājas Universitāte (LiepU)', links: [['Mājaslapa', 'https://www.liepu.lv/']] },
  { id: 'via', name: 'Vidzemes Augstskola (ViA)', links: [['Mājaslapa', 'https://va.lv/']] },
  { id: 'rta', name: 'Rēzeknes Tehnoloģiju akadēmija (RTA)', links: [['Mājaslapa', 'https://www.rta.lv/']] },
  { id: 'venta', name: 'Ventspils Augstskola', links: [['Mājaslapa', 'https://venta.lv/']] },
  { id: 'turiba', name: 'Biznesa augstskola Turība', links: [['Mājaslapa', 'https://www.turiba.lv/']] },
  { id: 'ba', name: 'Banku augstskola', links: [['Mājaslapa', 'https://www.ba.lv/']] },
  { id: 'riseba', name: 'RISEBA', links: [['Mājaslapa', 'https://www.riseba.lv/']] },
  { id: 'rgsl', name: 'Rīgas Juridiskā augstskola', links: [['Mājaslapa', 'https://www.rgsl.edu.lv/']] },
  { id: 'lka', name: 'Latvijas Kultūras akadēmija', links: [['Mājaslapa', 'https://www.lka.edu.lv/']] },
  { id: 'lma', name: 'Latvijas Mākslas akadēmija', links: [['Mājaslapa', 'https://www.lma.lv/']] },
  { id: 'jvlma', name: 'Jāzepa Vītola Latvijas Mūzikas akadēmija', links: [['Mājaslapa', 'https://www.jvlma.lv/']] },
  { id: 'eka', name: 'Ekonomikas un kultūras augstskola', links: [['Mājaslapa', 'https://www.eka.edu.lv/']] },
  { id: 'other', name: 'Cita augstskola vai koledža (pievienošu pats)', links: [] },
];
const profileOf = () => PROFILES.find(p => p.id === S.settings.profile) || null;

/* --- Struktūras pārbaude pēc profila --- */
function profileCheck() {
  const p = profileOf(), a = WORK?.acad; if (!p || !a) return null;
  const titles = a.sections.filter(s => s.kind === 'main').map(s => s.title);
  return p.keys.map((re, i) => { const want = p.parts.filter(x => !/^(Ievads|Secinājumi|Priekšlikumi|Nobeigums|Avoti)/.test(x[0]))[i]?.[0] || re.source; return { want: want.replace(/^\d+(\.|–\d+\.)\s*/, ''), ok: titles.some(t => re.test(t)) }; });
}

/* --- LAPA: Struktūras paraugi --- */
PAGES.struktura = {
  render() {
    const sel = S.structView || S.settings.profile || 'ped', p = PROFILES.find(x => x.id === sel) || PROFILES[0];
    const wt = WORK_TYPES[S.settings.workTypeId || 'bakalaura'];
    const pages = parseInt(String(wt.pages)) || 40;
    return `
    <div class="page-head"><div><h1>Struktūras paraugi</h1><p>Tipiska akadēmisko darbu uzbūve dažādās nozarēs</p></div>
      <div class="head-actions"><button class="btn" data-act="structCopy">${ico('copy')} Kopēt struktūru</button><button class="btn primary" data-act="structDoc">${ico('download')} Word veidne (.doc)</button></div></div>
    ${warnBox('Šie ir <b>vispārīgi paraugi</b>, kas balstīti uz izplatītu praksi Latvijas augstskolās. Noteicošās vienmēr ir <b>tavas augstskolas metodiskās vadlīnijas</b> un darba vadītāja norādes.')}
    ${hint('struktura', 'Kā izmantot paraugus', `<ol><li>Izvēlies savu <b>nozari</b> un <b>darba veidu</b> — redzēsi tipisku nodaļu secību, apjomu un saturu.</li><li><b>Word veidne</b> izveido dokumentu ar pareiziem virsrakstu stiliem (Virsraksts 1/2), Times New Roman 12 pt, 1,5 rindstarpu — tad Word var automātiski veidot saturu, un WriteVibe precīzi atpazīst nodaļas.</li><li>Iestatījumos izvēlētais profils pielāgo vārdu un avotu mērķi, citēšanas stilu un struktūras pārbaudi sadaļā “Mans darbs”.</li></ol>`)}
    <div class="card" style="margin-bottom:16px"><div class="row">
      <label class="f" style="flex:2;min-width:240px">Nozare<select data-change="structView">${PROFILES.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
      <label class="f" style="flex:1;min-width:200px">Darba veids<select data-bind="settings.workTypeId" data-rerender="1">${Object.entries(WORK_TYPES).map(([k, w]) => `<option value="${k}" ${(S.settings.workTypeId || 'bakalaura') === k ? 'selected' : ''}>${w.name}</option>`).join('')}</select></label>
      <button class="btn" data-act="profileApply" data-id="${p.id}" style="align-self:flex-end">${ico('check')} Lietot manam darbam</button></div>
      <p class="help" style="margin-top:8px">${esc(wt.name)}: tipiski ${wt.pages} lpp. pamatteksta, ${wt.sources}+ avoti. ${esc(wt.note)}</p></div>
    <div class="grid dash">
      <section class="card span-8"><div class="card-head"><h2>${ico('list')} Darba uzbūve</h2><span class="muted small">≈ lappuses no ${pages}</span></div>
        <div class="struct-list">
          <div class="struct-row front"><b>Titullapa · Anotācija (LV/EN) · Saturs</b><span class="muted small">pirms pamatteksta</span></div>
          ${p.parts.map(([t, pct, d]) => `<div class="struct-row"><div class="struct-main"><b>${esc(t)}</b><p class="small muted">${esc(d)}</p></div><div class="struct-pct"><span>≈ ${Math.max(1, Math.round(pages * pct / 100))} lpp.</span><div class="progress"><i style="width:${pct * 2.5}%"></i></div></div></div>`).join('')}
          <div class="struct-row front"><b>Izmantotās literatūras un avotu saraksts · Pielikumi</b><span class="muted small">pēc pamatteksta, neieskaita apjomā</span></div>
        </div></section>
      <div class="span-4 stack" style="gap:16px">
        <section class="card"><div class="card-head"><h2>${ico('target')} Ievadā jābūt</h2></div><ul class="tool-list">${p.intro.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>
        <section class="card"><div class="card-head"><h2>${ico('search')} Tipiskās metodes</h2></div><div class="ac-pills">${p.methods.map(m => `<span class="ac-pill opt">${esc(m)}</span>`).join('')}</div></section>
        <section class="card"><div class="card-head"><h2>${ico('sparkle')} Padomi</h2></div><ul class="tool-list tips">${p.tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="help" style="margin-top:8px">Citēšanas stils bieži: <b>${p.style === 'iso' ? 'ISO 690 / zemsvītras' : 'APA 7'}</b></p></section>
      </div>
      <section class="card span-12"><div class="card-head"><h2>${ico('pen')} Formulējumu paraugi</h2><span class="muted small">uzspied, lai nokopētu</span></div>
        <div class="grid cols-3">${[
          ['Mērķis', ['Izstrādāt … un aprobēt to …', 'Izvērtēt … ietekmi uz …', 'Noskaidrot … un sniegt priekšlikumus …']],
          ['Uzdevumi', ['Izpētīt zinātnisko literatūru un normatīvos dokumentus par …', 'Izstrādāt … kritērijus / modeli / programmu …', 'Aprobēt … un analizēt iegūtos rezultātus.', 'Izstrādāt ieteikumus …']],
          ['Hipotēze', ['Ja …, tad …', 'Pieņemam, ka … veicinās …', '… ir statistiski nozīmīga saistība ar …']],
          ['Objekts / priekšmets', ['Objekts — process vai parādība (piem., sporta un veselības mācību process).', 'Priekšmets — objekta aspekts, ko pēti (piem., šķēršļu joslas veidošanas kritēriji).']],
          ['Secinājumi', ['Izpētot … , secināts, ka …', 'Pētījuma rezultāti apliecina, ka …', 'Hipotēze apstiprinājās / daļēji apstiprinājās, jo …']],
          ['Anotācija (150–250 vārdi)', ['Tēma un aktualitāte → mērķis → metodes un dalībnieki → galvenie rezultāti → secinājumi → apjoms (lpp., tabulas, attēli, avoti, pielikumi) → atslēgvārdi (3–6).']],
        ].map(([h, arr]) => `<div><b class="small">${h}</b><div class="stack" style="gap:6px;margin-top:6px">${arr.map(x => `<button class="phrase" data-act="copyPlain" data-text="${esc(x)}">${esc(x)}</button>`).join('')}</div></div>`).join('')}</div></section>
    </div>`;
  },
};
function structText(p) { return p.parts.map(([t, , d]) => `${t}\n   ${d}`).join('\n'); }
function structDoc(p) {
  const head = t => `<h1 style="mso-style-name:'Heading 1'">${esc(t)}</h1>`;
  const body = `<p class=MsoTitle style="text-align:center"><b>${esc(S.profile.title || 'DARBA NOSAUKUMS')}</b></p><p style="text-align:center">${esc(WORK_TYPES[S.settings.workTypeId || 'bakalaura'].name)}</p><br clear=all style="page-break-before:always">`
    + ['ANOTĀCIJA', 'ABSTRACT', 'SATURS'].map(t => head(t) + '<p>&nbsp;</p>').join('')
    + p.parts.map(([t, , d]) => head(/^\d/.test(t) ? t.toUpperCase() : t.toUpperCase()) + `<p style="color:#888"><i>${esc(d)}</i></p>` + (/^\d/.test(t) ? `<h2>${esc(t.split(' ')[0])}1. Apakšnodaļa</h2><p>&nbsp;</p><h2>${esc(t.split(' ')[0])}2. Apakšnodaļa</h2><p>&nbsp;</p>` : '<p>&nbsp;</p>')).join('')
    + head('IZMANTOTĀS LITERATŪRAS UN AVOTU SARAKSTS') + '<p>&nbsp;</p>' + head('PIELIKUMI') + '<p>&nbsp;</p>';
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Veidne</title><style>
  @page{size:21cm 29.7cm;margin:2cm 2cm 2cm 3cm} body,p{font-family:"Times New Roman";font-size:12pt;line-height:150%;text-align:justify;margin:0}
  h1{mso-style-name:"Heading 1";font-family:"Times New Roman";font-size:14pt;font-weight:bold;text-align:center;text-transform:uppercase;page-break-before:always;margin:0 0 12pt}
  h2{mso-style-name:"Heading 2";font-family:"Times New Roman";font-size:12pt;font-weight:bold;margin:12pt 0 6pt}</style></head><body>${body}</body></html>`;
  download(new Blob(['﻿' + html], { type: 'application/msword' }), `Darba veidne - ${fileSafe(p.name.split(' ')[0])}.doc`);
}

/* --- Iestatījumu kartītes: profils un augstskola --- */
function profileCardHTML() {
  const p = profileOf(), wt = S.settings.workTypeId || 'bakalaura';
  return `<section class="card"><div class="card-head"><h2>${ico('book')} Darba profils</h2>${p ? '<span class="chip ok">iestatīts</span>' : ''}</div><div class="stack">
    <label class="f">Zinātņu nozare<select data-change="profileSel"><option value="">— izvēlies —</option>${PROFILES.map(x => `<option value="${x.id}" ${S.settings.profile === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <label class="f">Darba veids<select data-bind="settings.workTypeId">${Object.entries(WORK_TYPES).map(([k, w]) => `<option value="${k}" ${wt === k ? 'selected' : ''}>${w.name}</option>`).join('')}</select></label>
    <div class="row"><button class="btn sm primary" data-act="profileApply" data-id="${S.settings.profile || ''}" ${p ? '' : 'disabled'}>${ico('check')} Lietot ieteiktos mērķus un stilu</button><button class="btn sm" data-go="struktura">Struktūras paraugs</button></div>
    <p class="help">Profils pielāgo vārdu un avotu mērķi, citēšanas stilu un struktūras pārbaudi. Precīzos skaitļus ņem no savām vadlīnijām.</p></div></section>`;
}
function schoolCardHTML() {
  const sc = S.school || {};
  return `<section class="card"><div class="card-head"><h2>${ico('home')} Mana augstskola</h2>${sc.name ? `<span class="chip ok">${esc(sc.name.split(' (')[0])}</span>` : ''}</div><div class="stack">
    <label class="f">Augstskola<select data-change="schoolSel"><option value="">— izvēlies —</option>${SCHOOLS.map(x => `<option value="${x.id}" ${sc.id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    ${sc.id === 'other' || sc.custom ? `<label class="f">Nosaukums<input data-bind="school.name" value="${esc(sc.name || '')}" placeholder="Augstskolas vai koledžas nosaukums"></label>` : ''}
    <div class="list">${(sc.links || []).map((l, i) => `<div class="row nowrap"><input value="${esc(l[0])}" data-schoollink="${i}" data-k="0" style="flex:1;padding:6px 8px;font-size:13px"><input value="${esc(l[1])}" data-schoollink="${i}" data-k="1" style="flex:2;padding:6px 8px;font-size:13px"><button class="btn sm ghost icon danger" data-act="schoolLinkDel" data-i="${i}" title="Dzēst">${ico('x')}</button></div>`).join('')}</div>
    ${sc.id ? `<div class="row"><button class="btn sm" data-act="schoolLinkAdd">${ico('plus')} Pievienot saiti</button><span class="help">Piem., e-studijas, noslēguma darbu noteikumi, vadītāja e-pasts (mailto:)</span></div>` : ''}
    <p class="help">WriteVibe nevar tieši pieslēgties skolas sistēmām (tās prasa skolas paroli), tāpēc veido <b>īsceļus</b> — tie redzami Pārskatā.</p></div></section>`;
}
function schoolShortcutsHTML() {
  const sc = S.school; if (!sc || !(sc.links || []).length) return '';
  return `<section class="card span-12"><div class="card-head"><h2>${ico('home')} ${esc(sc.name || 'Mana augstskola')}</h2><a href="#iestatijumi" data-go="iestatijumi" data-focus="Mana augstskola" class="btn sm ghost">Labot</a></div>
    <div class="row">${sc.links.filter(l => l[1]).map(l => `<a class="btn" href="${esc(l[1])}" target="_blank" rel="noopener">${ico(/mailto:/.test(l[1]) ? 'pen' : 'ext')} ${esc(l[0] || l[1])}</a>`).join('')}</div></section>`;
}
document.addEventListener('input', e => { const t = e.target; if (t.dataset.schoollink !== undefined) { const i = +t.dataset.schoollink; S.school.links[i][+t.dataset.k] = t.value; save(); } });
Object.assign(CHANGE_EXTRA, {
  structView(el) { S.structView = el.value; save(); refresh(); },
  profileSel(el) { S.settings.profile = el.value; save(); refresh(); },
  schoolSel(el) { const s = SCHOOLS.find(x => x.id === el.value); S.school = s ? { id: s.id, name: s.id === 'other' ? '' : s.name, links: s.links.map(l => [...l]), custom: s.id === 'other' } : null; if (s && s.id !== 'other' && !S.profile.university) S.profile.university = s.name.split(' (')[0]; save(); refresh(); },
});
Object.assign(ACT_EXTRA, {
  async profileApply(el) {
    const p = PROFILES.find(x => x.id === (el.dataset.id || S.settings.profile)); if (!p) return;
    const wt = WORK_TYPES[S.settings.workTypeId || 'bakalaura'];
    if (!(await askOK(`Lietot profilu “${p.name}” (${wt.name})?\n\n• Vārdu mērķis: ${wt.words}\n• Min. avoti: ${wt.sources}\n• Stils: ${p.style === 'iso' ? 'ISO 690' : 'APA 7'}\n\nTos vēlāk vari mainīt pēc savām vadlīnijām.`))) return;
    S.settings.profile = p.id; S.settings.wordGoal = wt.words; S.settings.minSources = wt.sources; S.settings.style = p.style; S.profile.workType = wt.name;
    save(); track('profile_apply', { profile: p.id, type: S.settings.workTypeId || 'bakalaura' }); toast('Profils lietots'); refresh();
  },
  structCopy() { const p = PROFILES.find(x => x.id === (S.structView || S.settings.profile || 'ped')) || PROFILES[0]; copyText('Titullapa\nAnotācija (LV/EN)\nSaturs\n' + structText(p) + '\nIzmantotās literatūras un avotu saraksts\nPielikumi'); },
  structDoc() { const p = PROFILES.find(x => x.id === (S.structView || S.settings.profile || 'ped')) || PROFILES[0]; structDoc(p); track('struct_template', { profile: p.id }); },
  schoolLinkAdd() { S.school.links.push(['Saite', 'https://']); save(); refresh(); },
  schoolLinkDel(el) { S.school.links.splice(+el.dataset.i, 1); save(); refresh(); },
});
