# CalmWave – nybörjargenomgång (HTML / CSS / JavaScript)

## 1) Vad varje fil gör (enkelt förklarat)

## `index.html` (HTML = struktur)
HTML är “skelettet” på sidan. Här bestämmer vi **vad** som ska finnas:
- rubriker och texter
- knappar och toggle för att visa/dölja Igår-kurvan
- rutan där diagrammet ska visas (`<canvas id="pulseChart">`)
- röd/grön fördelningskort
- dialogrutan för reflektion
- MQTT-panelen (dold bakom en “Visa MQTT / Live-koppling”-länk)

HTML innehåller **ingen** beräkning av puls och **ingen** färglogik. Den bara pekar ut platser som JS och CSS jobbar med.

## `styles.css` (CSS = utseende)
CSS är “kläderna/designen”. Här bestämmer vi **hur** saker ser ut:
- färger (t.ex. röd för topp, grön för lugn, blå för dagens kurva)
- kortens form, luft (padding/margins), typsnitt
- hur toggle-knappen ser ut
- hur ämnespills (Matematik/Svenska/Engelska/...) visas ovanför diagrammet

Tips: om du vill ändra färg på ett ämnesblock i diagrammet måste du ändra på **två ställen**:
1. i `styles.css` (pillen ovanför diagrammet)
2. i `app.js` i listan `SUBJECTS` (själva blocket i diagrammet)

## `app.js` (JavaScript = logik/beteende)
JavaScript är “hjärnan”. Här bestämmer vi **vad som händer**:
- skapar exempeldata (BPM-värden) för Igår och Idag
- räknar ut vilka minuter som är över normalspann (rött) och inom (grönt)
- hittar röda stigande partier (när kurvan går upp över gränsen)
- ritar diagrammet med Chart.js
- ritar ämnesblocken i bakgrunden (plugin i Chart.js)
- hanterar klick på knappar/toggles
- kopplar in live-data via MQTT (samma idé som i `index3_template.html`)

## `index3_template.html` (enkel mall för MQTT)
Det här är en liten “testfil” som visar grundidén:
1. anslut till MQTT
2. prenumerera på topic `mdu/calmwave/sensor/elev`
3. läs inkommande JSON
4. plocka ut `bpm`
5. rita värdet i ett diagram

Den är bra att förstå först, eftersom `app.js` gör samma sak men i ett större gränssnitt.

## `data.json` (testdata)
En liten testfil som liknar ett MQTT-meddelande. Knappen “Testa data.json” i dashboarden läser den och skickar in BPM-värdet i diagrammet.

---

## 2) Hur filerna hänger ihop (flödet)

1. Webbläsaren öppnar `index.html`
2. `index.html` laddar in `styles.css` → sidan får design
3. `index.html` laddar in externa bibliotek:
   - Bootstrap (layout/collapse)
   - Chart.js (diagram)
   - (inga MQTT-bibliotek i webbläsaren – se `server.js`)
4. `index.html` laddar in `app.js`
5. `server.js` startar `mosquitto_sub` mot `test.mosquitto.org:1883` och lägger varje
   meddelande i en snapshot på `/api/latest`.
6. `app.js` kör `init()` när sidan är klar:
   - kopplar knappar
   - ritar tom live-graf
   - börjar hämta `/api/latest` varje sekund
   - stoppar nya BPM-värden i diagrammet (de senaste 20)
   - räknar ut röd/grön fördelning och visar röda stigande partier

---

## 3) Vad som ändrats

Jag har gjort en första strukturerad version (utan att göra allt för stort på en gång):

### A. Ämnesöversikt i bakgrunden (klart i denna version)
- Diagrammet visar ett helt skoldagsexempel (Matematik, Svenska, Engelska, SO, Idrott + raster/lunch).
- Varje ämne har ett eget färgblock i bakgrunden så att kurvan fortfarande är huvudfokus.
- Ämnesnamnen visas diskret i diagrammets överkant + som “pills” ovanför diagrammet.

### B. On/off för jämförelsekurva (klart i denna version)
- Ny toggle: **“Visa Igår (svagare jämförelsekurva)”**
- Det gör att läraren kan stänga av Igår och bara se den starka Idag-kurvan.

### C. Tydlig röd/grön fördelning (klart i denna version)
- Kortet visar procent + minuter över normalspann (rött) och inom normalspann (grönt).
- Texten förklarar t.ex. hur många minuter av hela perioden som är röda.

### D. Tydlig indikation på röda stigande partier (klart i denna version)
- En egen ruta under diagrammet listar uppgångar över normalgränsen (t.ex. “Svenska 10:00–10:20…”).
- Det hjälper läraren att snabbt se var belastningen ökade.

### E. MQTT-koppling (förberedd / samma idé som template)
- Teknikpanelen använder topic `mdu/calmwave/sensor/elev` (samma som `index3_template.html`).
- `server.js` kör `mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v` och samlar **alla** meddelanden (även när `finger:false`).
- `app.js` hämtar `/api/latest` varje sekund och uppdaterar samma "Idag"-kurva och samma rutor som förut. **Ingen WebSocket/mqtt.js används längre.**
- Live-panelens grid är anpassad efter fälten i meddelandet: BPM, medel-BPM, antal meddelanden, senast mottaget, SpO₂, finger, IR, RED och sensor.
- De senaste 20 BPM-mätningarna ligger i `state.liveSeries` – samma idé som `myData` i `index3_template.html`.
- En testknapp finns också för `data.json`.
---

## 4) Viktig koppling till `index3_template.html` (MQTT + BPM)

I `index3_template.html` finns den här viktiga logiken:
- topic: `mdu/calmwave/sensor/elev`
- läsa meddelande: `client.on("message", ...)`
- plocka ut BPM: `reading.bpm`
- uppdatera diagram: `pulseChart.update()`

I den nya lösningen finns samma idé, men uppdelad i funktioner:
- `server.js` – kör `mosquitto_sub` på port 1883, plockar ut `bpm`/`avgBpm` och sparar
  de senaste 20 punkterna i `/api/latest` (samma som `myData` i template:n)
- `pollBridge()` – hämtar snapshoten med `fetch` (vanlig HTTP, **ingen WebSocket**)
- `applyBridgeSnapshot()` – uppdaterar rutorna och stoppar nya punkter i diagrammet
- `extractBpmFromPayload()` – används av testknappen för `data.json`
- `refreshChart()` – ritar om

Det gör koden lättare att läsa för nybörjare, eftersom varje funktion har ett tydligt ansvar.

---

## 5) Nästa steg (om du vill bygga vidare)
- Koppla live-BPM till rätt tidpunkt i skoldagen (i stället för att bara “skjuta in” värdet i slutet).
- Låta varje ämne ha sin egen “lektionsvy” (klick på ämnesblock -> visa 60-minutersvy).
- Spara reflektioner i `localStorage` så de finns kvar efter uppdatering.
- Koppla riktiga MAX30102-mätningar från NodeMCU/Node-RED till MQTT-topicen.
