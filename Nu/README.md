Du är en senior frontend-utvecklare och UX/informationsdesigner. Hjälp mig att bygga en Proof of Concept (PoC) för projektet **CalmWave** – ett digitalt stödsystem för ungdomar med ADHD i skolmiljö.

### 1. Projektkontext, Informationsdesign & Etik
- **Koncept:** Systemet utgår från en sensor (pulssensor MAX30102) som mäter elevens hjärtfrekvens (BPM). I nästa steg ska systemet stödja tre vyer (lärare, elev, vårdnadshavare), men i denna PoC fokuserar vi enbart på **en huvudvy: Lärardashboarden** (anpassad för laptop/iPad).
- **Informationsdesign-krav:** Rå sensordata ska omvandlas till begriplig, kontextanpassad information med tydlig visuell hierarki och låg kognitiv belastning. Läraren ska snabbt kunna avkoda om elevens puls avviker från en individuell baslinje (t.ex. normalnivå ~75 BPM) utan att behöva tolka rådata.
- **Icke-dömande & etiskt gränssnitt:** Undvik larmröda färger, sirener, utropstecken eller ord som "varning", "larm", "stressad" eller "onormal". Formulera texter neutralt och stödjande som ett underlag för omtanke, paus eller anpassning – aldrig som en diagnos, bedömning eller övervakning.
- **Pseudonymisering:** Använd en pseudonymiserad elevidentitet i gränssnitt och data (t.ex. `Elev-ID: CW-04` och ett fiktivt/alias-namn som `Elev #04`), utan personnummer, fullständigt namn eller känslig journalinformation.
- **Tydlig status vid tappad signal (fail-safe):** Systemet ska hantera situationer där sensorn tappar uppkoppling eller ingen ny data kommer in. Då ska gränssnittet tydligt visa `Signal saknas / Paused` med tidsangivelse för senaste mätpunkt, så att läraren inte tolkar utebliven data som att allt är oförändrat eller normalt.
- **Viktigt:** Systemet är ett pedagogiskt stöd och underlag för samtal/paus – inte ett medicinskt diagnosverktyg.

### 2. Teknisk stack & Struktur
Bygg projektet med ren, modulär **HTML5, CSS3 och Vanilla JavaScript (ES-moduler)** samt **Chart.js** (via CDN eller npm). Skapa följande mappstruktur i roten:

```text
calmwave/
├── index.html
├── css/
│   └── style.css
└── js/
    ├── app.js               # Huvudlogik, DOM-hantering, statuslägen och koppling mellan moduler
    ├── chartConfig.js       # Chart.js-instans, baslinje och lugn färgkodning
    ├── pulseEvaluator.js    # Logik som jämför aktuell BPM mot elevens baslinje utan dömande etiketter
    └── pulseSimulator.js    # Simulerar sensordata (JSON-format som matchar NodeMCU/MAX30102)
```

### 3. Fiktivt skolschema och aktivitetskontext
- Dashboarden ska visa ett tydligt markerat, fiktivt dagschema med lektioner och aktiviteter.
- Läraren ska kunna välja en aktivitet i schemat. Valet anger sammanhang för nästa simulerade pulsmätning och ska synas tillsammans med elevens puls.
- Simulerad puls ska variera måttligt beroende på aktivitetstyp, exempelvis lugnt individuellt arbete, grupparbete, lunchrast eller rörelse/idrott. Aktivitetens påverkan är en förenklad PoC-parameter, inte en förutsägelse av en verklig elevs puls.
- Mätningar sker fortsatt var tionde minut. Ett schema-/aktivitetsval skapar inte en extra mätpunkt.
- Visa en neutral förklaring om att puls kan påverkas av aktivitet och annat sammanhang. Pulsvariationer ska inte ensamma tolkas som stress, mående, diagnos eller behov av ingripande.
- Exempelschema:

| Tid | Lektion/aktivitet | Simulerad kontext |
|---|---|---|
| 08:15–09:00 | Individuell planering | Lugn aktivitet |
| 09:10–10:00 | Matematik, eget arbete | Låg aktivitet |
| 10:15–11:00 | Idrott och rörelse | Rörelse |
| 11:00–11:40 | Lunchrast | Rast |
| 12:00–12:50 | Grupparbete | Samarbete |
| 13:00–13:45 | Läsning och återhämtning | Lugn aktivitet |

## Visualisering

Ur ett **informationsdesignperspektiv** handlar visualiseringen i CalmWave om att omvandla rå sensordata till begriplig, kontextanpassad information med tydlig hierarki och låg kognitiv belastning. Systemet utgår från **en sensor** som fångar upp kroppens mätvärden (såsom puls) och fördelar samma data i **tre rollanpassade vyer**:

- **Lärare (laptop/iPad):** Dashboard med pulsgraf över tid, dagsöversikt, tydliga markeringar vid avvikelser från elevens normalnivå samt notiser för uppföljning – t.ex.: *"Förändringar i elevens mätvärden har registrerats. Kontrollera om eleven behöver stöd eller en paus"*.
- **Skolelev:** Avskalad och lugn vy utan komplexa grafer eller stressande varningsmarkeringar, där behov av återhämtning möts med en enkel aktivitet som hjälper hjärnan att koppla av – såsom ett pussel eller ett flash-card.
- **Vårdnadshavare (mobil):** Mobilvy med grafer, diagram och dagöversikt över skoldagen, klickbara avvikelser och förklarande information som skapar sammanhang.

### Färgpalett

Paletten är framtagen för låg kognitiv belastning, tydlig hierarki och ett lugnt, icke-dömande visuellt uttryck utan skarpa larmfärger:

| Nivå | Namn | HEX | Tänkt användning i CalmWave |
| :--- | :--- | :--- | :--- |
| **01** | **Clinic Night** | `#0F1915` | Högkontrast för rubriker, primär text, baslinje-/avvikelsefokus och tydlig avgränsning |
| **02** | **Deep Pine** | `#22362C` | Sekundära mörka ytor, etiketter, ikoner eller tydliga datamarkeringar |
| **03** | **Fresh Mint** | `#6DBF92` | Lugn/positiv indikator för baslinjenära mätvärden och återhämtning |
| **04** | **Soft Sage** | `#BED2CA` | Mjuka kortytor, avgränsningar, sekundära bakgrunder eller stödytor |
| **05** | **Paper** | `#F4F4F4` | Ljus basbakgrund för hög läsbarhet och lugn visuell rytm |
```[cite: 1]

---

### 2. CSS-variabler (`:root`) och Copilot-tillägg för färgpaletten

Lägg in dessa CSS-variabler i `css/style.css` (och låt `chartConfig.js` läsa dem med `getComputedStyle(document.documentElement)` så att grafen och resten av UI:t delar samma färger):

```css
:root {
  --cw-clinic-night: #0F1915;
  --cw-deep-pine: #22362C;
  --cw-fresh-mint: #6DBF92;
  --cw-soft-sage: #BED2CA;
  --cw-paper: #F4F4F4;

  /* Semantiska roller för CalmWave */
  --bg-page: var(--cw-paper);
  --bg-surface: var(--cw-soft-sage);
  --text-primary: var(--cw-clinic-night);
  --text-secondary: var(--cw-deep-pine);
  --accent-calm: var(--cw-fresh-mint);
  --accent-contrast: var(--cw-deep-pine);
}
```

Och här är en kort textsnutt du kan klistra in i din VS Code Copilot-prompt under **Design & Färgpalett**:

```markdown
- **Färgpalett (CSS-variabler i `:root`):** Använd exakt följande färger utan larmröda nyanser:
  `--cw-clinic-night: #0F1915` (primär text, rubriker, skarp kontrast),
  `--cw-deep-pine: #22362C` (sekundär text/ikoner/avvikelsefokus),
  `--cw-fresh-mint: #6DBF92` (lugn indikator/baslinjenära läge),
  `--cw-soft-sage: #BED2CA` (kortytor/avgränsningar),
  `--cw-paper: #F4F4F4` (huvudbakgrund).
  Låt `chartConfig.js` hämta färgvärdena från CSS-variablerna så att grafen följer samma tema.

```