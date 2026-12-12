# Terminālis — akadēmiskā darba panelis

<img src="logo.svg" width="72" align="right" alt="Terminālis logo">

Panelis bakalaura, maģistra, diplomdarba vai kursa darba rakstīšanai. Strādā pārlūkā datorā, planšetē un telefonā, gaišajā un tumšajā režīmā. Var to instalēt kā lietotni.

**Atvērt:** https://cadet-tools.github.io/teaching-panel/ *(kad ir ieslēgts GitHub Pages, sk. zemāk)*

## Ko tas dara

| Sadaļa | Funkcijas |
|---|---|
| **Pārskats** | Atskaite līdz termiņam, dienas vārdu temps, progress, darba sērija, 14 dienu grafiks, sasniegumi, motivācija |
| **Rakstīšana** | Melnraksts pa nodaļām, akadēmiskās frāzes, atsauču ievietošana no avotiem, ideju piezīmes, kopijas un atjaunošana, eksports uz Word (.doc) un .txt, fokusa režīms |
| **Uzdevumi** | Darāmie darbi ar prioritāti, termiņu un nodaļu |
| **Fokuss** | Pomodoro taimeris (25/50/90 min), statistika, skaņas signāls un paziņojumi, fona mūzikas saites |
| **Avotu bibliotēka** | APA 7 / ISO 690 ģenerators (LV vai EN saīsinājumi), 7 avotu tipi, ielāde pēc DOI (Crossref) un ISBN (Open Library), kopēšana ar slīprakstu uz Word |
| **Avotu pārbaude** | Kļūdas ierakstos (gads, DOI, ISBN kontrolsumma, URL, trūkstoši lauki, dublikāti), necitēti avoti, atsauces tekstā bez avota, % svešvalodā un jaunu avotu īpatsvars |
| **Datu bāzes** | Pievieno vai noņem datu bāzes, ātrā meklēšana, meklēšanas žurnāls metodoloģijas aprakstam |
| **Vadlīniju izvilkums** | Augšupielādē metodiskos norādījumus (PDF/DOCX/TXT). Panelis sakārto prasības pa tēmām ar norādi uz dokumentu un lappusi, un poga **Pārbaudīt oriģinālā** atver tieši to vietu |
| **Prasību saraksts** | Pārbaudes saraksts pirms iesniegšanas, ar saitēm uz vadlīniju lappusēm |
| **Iestatījumi un dati** | Profils, termiņš, mērķi, stils, izskats, pilna kopija (eksports/imports), automātiska saglabāšana failā datorā |

> ⚠️ Vadlīniju izvilkumu un avotu pārbaudi veic automātika, tāpēc tās var kļūdīties. Vienmēr salīdzini ar oriģinālo dokumentu un ar sava vadītāja norādēm.

## Kur glabājas dati

- **Tikai tavā pārlūkā** (localStorage + IndexedDB). Uz serveri nekas netiek sūtīts, arī tad, ja lapa atvērta no GitHub.
- **Datorā:** sadaļā *Iestatījumi → Dati*:
  - **Lejupielādēt pilnu kopiju** saglabā `.json` failu ar visiem datiem (teksts, avoti, dokumenti, kopijas). To pašu failu var ielādēt citā datorā vai pārlūkā.
  - **Izvēlēties failu datorā** (Chrome/Edge) ieraksta katru izmaiņu automātiski tavā izvēlētajā failā, piem., OneDrive vai Google Drive mapē.
- Ja notīrīsi pārlūka datus, informācija pazudīs. Tāpēc veido kopiju reizi nedēļā (panelis to atgādinās).

Internets vajadzīgs tikai DOI/ISBN ielādei un pirmajai PDF/DOCX apstrādei (bibliotēkas no cdnjs). Pārējais strādā arī bezsaistē.

## Uzlikšana uz GitHub Pages

1. Repozitorijā atver **Settings → Pages**.
2. Sadaļā *Build and deployment*, laukā **Source**, izvēlies **Deploy from a branch**.
3. Kā **Branch** izvēlies `main` un mapi `/ (root)`, tad spied **Save**.
4. Pēc 1–2 minūtēm panelis būs pieejams adresē `https://cadet-tools.github.io/teaching-panel/`.

Lokāli var vienkārši atvērt `index.html` pārlūkā. Tad nedarbosies tikai bezsaistes režīms un instalēšana kā lietotnei.

## Faili

```
index.html             viss panelis vienā failā (HTML + CSS + JS)
logo.svg               logo
manifest.webmanifest   lietotnes (PWA) apraksts
sw.js                  bezsaistes kešatmiņa
icons/                 lietotnes ikonas
```

## Īsinājumtaustiņi

`Ctrl+S` izveido teksta kopiju · `Esc` iziet no fokusa režīma vai aizver logu · `Alt+1…9` pāriet uz sadaļu

---
Terminālis v5 · [CADET.LV](https://cadet.lv)
