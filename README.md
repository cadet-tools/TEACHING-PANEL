# Terminālis — akadēmiskā darba panelis

<img src="logo.svg" width="72" align="right" alt="Terminālis logo">

Panelis bakalaura, maģistra, diplomdarba vai kursa darba izstrādei. Darbu raksti Word, bet panelī seko progresam, pārbaudi darbu un avotus. Strādā pārlūkā datorā, planšetē un telefonā, gaišajā un tumšajā režīmā. Var to instalēt kā lietotni.

**Atvērt:** https://cadet-tools.github.io/teaching-panel/ *(kad ir ieslēgts GitHub Pages, sk. zemāk)*

## Ko tas dara

| Sadaļa | Funkcijas |
|---|---|
| **Pārskats** | Atskaite līdz termiņam, dienas vārdu temps (no ieliktajām darba versijām), progress, darba sērija, 14 dienu grafiks, sasniegumi, motivācija |
| **Mans darbs** | Darbu raksti Word kā parasti, šeit ieliec failu (.docx, .doc, .odt, .rtf, .pdf, .html, .txt): vārdi pamattekstā un pa nodaļām, struktūra, **atsauces tekstā ↔ avotu saraksts**, avotu saraksta kvalitāte, tabulu/attēlu numerācija, noformējuma sīkumi, versiju vēsture, nodaļu statuss, vadītāja piezīmes → uzdevumi, akadēmiskās frāzes kopēšanai |
| **CHEAKER** | Poga **Pārbaudīt CHEAKER** atver [CHEAKER](https://github.com/cadet-tools/cheaker) un nodod tam darbu: redzi to, ko redzēs pārbaudītājs (metadati, AI pazīmes, stils, jautājumi). Rezultāts atgriežas panelī |
| **Uzdevumi** | Darāmie darbi ar prioritāti, termiņu un nodaļu |
| **Fokuss** | Pomodoro taimeris (25/50/90 min), statistika, skaņas signāls un paziņojumi, fona mūzikas saites |
| **Rīki** | Valodas, tulkošanas (Hugo.lv, Tilde, DeepL, Google Translate), terminoloģijas (termini.gov.lv, AkadTerm, Tēzaurs, IATE), avotu (Zotero, Scholar, NotebookLM u. c.) un AI rīki ar iespējām un padomiem darbam; **saišu tīrītājs** (`utm_source=chatgpt.com`), **formatējuma tīrītājs** (“Notepad” metode), gatavas AI uzvednes; savi rīki |
| **Terminoloģija** | “Mans darbs” → *Mani termini* (termins + nevēlamie varianti), paralēli lietoti līdzīgi jēdzieni (prasme/iemaņa u. c.), valodas ieteikumi (“sekojošs”, “pielietot”, anglicismi), saīsinājumi bez atšifrējuma |
| **AI palīgs** | Lietotāja paša AI (Google Gemini — bezmaksas atslēga ar Google kontu, OpenAI, Claude, OpenAI-saderīgs): kritiska recenzija, terminoloģija, mērķis ↔ secinājumi, jautājumi aizstāvēšanai, struktūra. Atslēga glabājas tikai ierīcē |
| **Avotu bibliotēka** | APA 7 / ISO 690 ģenerators (LV vai EN saīsinājumi), 7 avotu tipi, ielāde pēc DOI (Crossref) un ISBN (Open Library), kopēšana ar slīprakstu uz Word |
| **Avotu pārbaude** | Kļūdas ierakstos (gads, DOI, ISBN kontrolsumma, URL, trūkstoši lauki, dublikāti), necitēti avoti, atsauces tekstā bez avota, % svešvalodā un jaunu avotu īpatsvars |
| **Datu bāzes** | Pievieno vai noņem datu bāzes, ātrā meklēšana, meklēšanas žurnāls metodoloģijas aprakstam |
| **Struktūras paraugi** | Darba uzbūve 9 nozarēs (pedagoģija un sports, sociālās, veselības, ekonomika, IT, tiesības, humanitārās, dabaszinātnes, tūrisms un rekreācija) un 5 darba veidiem: nodaļas, apjoms, ievada elementi, metodes, formulējumu paraugi, **Word veidne ar pareiziem virsrakstu stiliem** |
| **Vadlīniju izvilkums** | Augšupielādē metodiskos norādījumus (PDF/DOCX/TXT). Panelis sakārto prasības pa tēmām ar norādi uz dokumentu un lappusi, un poga **Pārbaudīt oriģinālā** atver tieši to vietu |
| **Prasību saraksts** | Pārbaudes saraksts pirms iesniegšanas, ar saitēm uz vadlīniju lappusēm |
| **Iestatījumi un dati** | Google konts un sinhronizācija, **darba profils** (nozare + darba veids → mērķi un stils), **mana augstskola** (īsceļi uz e-studijām, bibliotēku u. c.; var pievienot savu), AI pieslēgšana, profils, termiņš, mērķi, avotu stils, **pilna krāsu pielāgošana** (11 krāsas katram režīmam ar pilna spektra krāsu logu, 9 gatavas tēmas, kontrasta pārbaude, stūru noapaļojums, tēmas kopēšana), pilna kopija (eksports/imports), automātiska saglabāšana failā datorā |

> ⚠️ Vadlīniju izvilkumu un avotu pārbaudi veic automātika, tāpēc tās var kļūdīties. Vienmēr salīdzini ar oriģinālo dokumentu un ar sava vadītāja norādēm.

## Izstrādātājs

**Jānis Eglis**

Rīkā skaties arī sadaļas **Par rīku** un **Privātuma politika**. Saites uz tām ir kājenē katrā lapā.

## Kur glabājas dati

- **Tikai tavā pārlūkā** (localStorage + IndexedDB). Uz serveri nekas netiek sūtīts, arī tad, ja lapa atvērta no GitHub.
- **Datorā:** sadaļā *Iestatījumi → Dati*:
  - **Lejupielādēt pilnu kopiju** saglabā `.json` failu ar visiem datiem (teksts, avoti, dokumenti, kopijas). To pašu failu var ielādēt citā datorā vai pārlūkā.
  - **Izvēlēties failu datorā** (Chrome/Edge) ieraksta katru izmaiņu automātiski tavā izvēlētajā failā, piem., OneDrive vai Google Drive mapē.
- Ja notīrīsi pārlūka datus, informācija pazudīs. Tāpēc veido kopiju reizi nedēļā (panelis to atgādinās).

Internets vajadzīgs tikai DOI/ISBN ielādei un pirmajai PDF/DOCX apstrādei (bibliotēkas no cdnjs). Pārējais strādā arī bezsaistē.

**CHEAKER savienojums** darbojas, kad panelis atvērts no GitHub Pages (vai `localhost`). Darba fails tiek nodots CHEAKER cilnei pārlūkā ar `postMessage`, nevis augšupielādēts. CHEAKER adresi var mainīt sadaļā *Iestatījumi*.

## Google pieslēgšanās un sinhronizācija

Lietotājs piesakās ar savu Google kontu. Dati sinhronizējas starp viņa ierīcēm caur **viņa paša Google Drive** (slēptā lietotnes mapē, `drive.appdata`). Izstrādātājam serveris nav vajadzīgs, un viņam nav piekļuves datiem. Telefonu var pieslēgt ar QR kodu (*Iestatījumi → Atvērt telefonā*). Darba failu un vadlīniju dokumentus sinhronizē ar pogu ☁.

Kamēr `config.js` ir tukšs, panelis strādā bez pieslēgšanās, un dati glabājas tikai pārlūkā.

### Google iestatīšana (vienreiz, ~10 min)

1. Atver **https://console.cloud.google.com** → augšā projekta izvēlne → **New project** → nosaukums `Terminalis` → **Create**.
2. **APIs & Services → Library** → meklē **Google Drive API** → **Enable**.
3. **Google Auth Platform** (agrāk “OAuth consent screen”) → **Get started**:
   - *App name*: `Terminālis`, *User support email*: tavs e-pasts;
   - *Audience*: **External**;
   - *Contact information*: tavs e-pasts → **Create**.
4. **Branding**: *Application home page* `https://cadet-tools.github.io/teaching-panel/`, *Privacy policy* `https://cadet-tools.github.io/teaching-panel/privacy.html`. Logo neliec (citādi Google prasīs zīmola pārbaudi).
5. **Data access → Add or remove scopes** → atzīmē `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`, `.../auth/drive.appdata`, `.../auth/drive.file` → **Update → Save**. Visas šīs atļaujas pēc Google klasifikācijas ir *nesensitīvas*, tāpēc ilga pārbaude nav vajadzīga.
6. **Audience → Publish app** (statuss **In production**). Testēšanas režīmā var pieslēgties tikai pievienotie testētāji, un pieslēgšanās beidzas pēc 7 dienām.
7. **Clients → Create client** → *Application type* **Web application** → *Authorized JavaScript origins*: `https://cadet-tools.github.io` (testiem arī `http://localhost:8000`) → **Create** → nokopē **Client ID**.
8. *(Analītika)* **https://analytics.google.com** → **Admin → Create → Property** `Terminālis` → **Web** stream ar adresi `cadet-tools.github.io/teaching-panel` → nokopē **Measurement ID** (`G-…`). Ieteicams: *Data retention* → 14 mēneši, *Google signals* izslēgts.
9. GitHub repozitorijā atver **config.js** → zīmulītis (Edit) → ielīmē abus ID → **Commit changes**. Pēc 1–2 minūtēm pieslēgšanās darbojas.

> GA4 tiek ielādēts **tikai pēc lietotāja piekrišanas** (ES prasība). Lietotāju skaitam tiek izmantots pseidonīms ID (SHA-256 no Google konta ID), nevis e-pasts.

## Uzlikšana uz GitHub Pages

1. Repozitorijā atver **Settings → Pages**.
2. Sadaļā *Build and deployment*, laukā **Source**, izvēlies **Deploy from a branch**.
3. Kā **Branch** izvēlies `main` un mapi `/ (root)`, tad spied **Save**.
4. Pēc 1–2 minūtēm panelis būs pieejams adresē `https://cadet-tools.github.io/teaching-panel/`.

Lokāli var vienkārši atvērt `index.html` pārlūkā. Tad nedarbosies tikai bezsaistes režīms un instalēšana kā lietotnei.

## Faili

```
index.html             viss panelis vienā failā (HTML + CSS + JS, ieskaitot academic.js no CHEAKER)
config.js              Google Client ID un GA4 Measurement ID (aizpilda administrators)
privacy.html           privātuma politika (publiska saite Google pieslēgšanās ekrānam)
logo.svg               logo
manifest.webmanifest   lietotnes (PWA) apraksts
sw.js                  bezsaistes kešatmiņa
icons/                 lietotnes ikonas
```

## Īsinājumtaustiņi

`Esc` aizver logu vai izvēlni · `Alt+1…9` pāriet uz sadaļu

---
Terminālis v5.3 · Izstrādātājs **Jānis Eglis** · © 2026
