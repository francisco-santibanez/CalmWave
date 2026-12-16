### PowerPoint-mall ("Presentation Formula") – Slide för Slide
### Slide 1: Titel & Agenda
Talare: Person 1
På sliden:
CalmWave – Från sensor till kunskap (Kurs: ITE130 – Interaktiva användargränssnitt)
Gruppmedlemmar: [Era 4 namn]
Agenda: 1. Sensor & Syfte · 2. Arduino & GitHub · 3. MQTT · 4. Gränssnitt & Demo · 5. Kunskap
Att prata fritt om: Kort om att ni byggt ett digitalt stödsystem för elever med ADHD och lärare, och att ni nu går igenom hela kedjan från hårdvara till mänsklig kunskap.

### Slide 2: Syfte, Användare & Kontext
Talare: Person 1
På sliden:
Målgrupp: Elever med ADHD & deras lärare
Behov: Upptäcka överstimulering tidigt utan att störa lektionen
Princip: Ett underlag för dialog – inte ett diagnosverktyg
(Bild/ikon: Elev + Lärare + Klocka/Armband)
Att prata fritt om: Varför en vanlig skoldag (ljud, förflyttningar, olika ämnen) skapar olika reaktioner, och varför CalmWave bara är ett stöd bredvid lärarens egen blick.

### Slide 3: Del 1 – Sensor, I2C & Sensorskydd
Talare: Person 1
På sliden:
Sensor: MAX30102 (rött & infrarött ljus → puls)
Mikrokontroller: NodeMCU 1.0 (ESP-8266)
I2C (tvåvägskommunikation): SCL · SDA · 3.3V · GND
Sensorskydd: Avskärmning mot störande ljus och rörelse
(Bild: Foto på er riktiga koppling + sensorskyddet)
Att prata fritt om: Hur optisk pulsmätning fungerar, vad de 4 I2C-pinnarna gör och varför ni byggde ett fysiskt skydd runt sensorn.

### Slide 4: Del 2 – Arduino IDE & Sensorns JSON-paket (Person 2)
På sliden:
Miljö: Arduino IDE (C++ & bibliotek för MAX30102 + WiFi/MQTT)
Flöde: setup() (Serial.begin()) → loop() (läser puls & ljus)
JSON ut till MQTT:
{"bpm":72.3,"avgBpm":74,"spo2":0,"ir":12345,"red":6789,"finger":true}
Att prata fritt om: Att NodeMCU inte bara skickar bpm, utan även medelvärde (avgBpm), om fingret är på (finger) och råsignalerna (ir/red) så att gränssnittet kan visa sensorstatus i realtid.

### Slide 5: Git, GitHub, README & BOM (Person 2)
På sliden:
Samarbete i Git:
git clone https://... & git pull
git status → git add . → git commit -m "..." → git push origin master
Dokumentation i repot: Steg-för-steg-README.md + BOM (komponentlista) + kod
(Skärmdump: Ert GitHub-repo med README och BOM)
Att prata fritt om: Hur alla 4 kunde jobba i samma repo utan krockar, och att målet med README och BOM är att nästa års studenter ska kunna bygga exakt samma sak steg för steg.

### Slide 6: Del 3 – MQTT i terminal & vår lokala Bridge (Person 3)
På sliden:
Källa: MAX30102 / NodeMCU → Broker test.mosquitto.org:1883
Topic: mdu/calmwave/sensor/elev
Terminal (Mosquitto):
brew services start mosquitto
mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v
mosquitto_pub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -m "hello from mac"
Lösning utan WebSocket (server.js):
mosquitto_sub (TCP 1883) → node server.js → HTTP /api/latest → app.js
Att prata fritt om: Förklara Publisher, Broker, Subscriber och topic. Berätta sedan er smarta tekniska poäng: webbläsaren kan inte ta emot MQTT på port 1883 direkt, så i stället för WebSockets kör server.js mosquitto_sub i bakgrunden, filtrerar bort brus (<30 eller >200 BPM) och skickar ut datan som JSON via HTTP till webbläsaren!

### Slide 7: Del 4 – Gränssnitt: Användar- & Kontextanalys (Person 4)
På sliden:
Användare: Elev med ADHD & Lärare i klassrummet
Kontextanpassade designval:
Lugna färger (blågrå, salviagrön, korallröd) → låg kognitiv belastning
Ämnesschema (08:15–14:35) kopplar puls till lektioner (Matte, Svenska, Engelska, SO, Idrott)
Uppförsbacke (röd) vs Nedförsbacke (grön återhämtning)
Tyst överblick: Röd/grön stapel + textruta för Röda stigande partier
Att prata fritt om: Hur varje del på skärmen finns där av en anledning för användaren – t.ex. att man kan stänga av gårdagens kurva (Visa Igår-toggle) för att minska synintryck, och att dialogrutan låter elev och lärare skriva ner vad som faktiskt hjälpte.

### Slide 8: Del 4 – Vad som är vad i koden (Person 4)
På sliden:
index.html: Struktur (div, id, class, Bootstrap 5, <canvas id="pulseChart">, 9 live-rutor)
styles.css: CSS-variabler (--cw-sage, --cw-coral, --cw-slate), switch-toggle & staplar
app.js:
fetch('/api/latest') hämtar live-data varje sekund (pollBridge)
Array/Object: SUBJECTS (schema) & state.liveSeries (senaste 20 BPM)
Chart.js + plugins ritar kurva, ämnesblock & pratbubblor
Att prata fritt om: Peka kort på hur HTML (skelett), CSS (utseende) och JS (hjärna/logik) samarbetar, och hur app.js automatiskt hittar stigande röda partier med findRisingRedSegments().

### Slide 9: Live-Demo – CalmWave i drift (Person 4 + stöd av Person 3)
På sliden:
DEMO
Live-läge: Visa de 9 sensorrutorna + Nu XX BPM ↑/↓ (skicka ev. ett live- eller data.json-test)
Skoldagsläge (Upprepande / Oförutsägbart): Visa ämnesblock i bakgrunden
Toggle: Slå av/på Visa Igår
Insikt & Dialog: Visa rutan Röda stigande partier, röd/grön stapel och spara en reflektion (pratbubbla i grafen!)
Att prata fritt om: Växla till webbläsaren på localhost:8787 och klicka igenom punkterna 1–4 i lugn takt. Om ni inte har sensorn på fingret live går det utmärkt att visa mosquitto_pub från terminalen eller klicka på "Testa data.json" i footern!

### Slide 10: Del 5 – Från data till kunskap (Alla 4)
På sliden:
Data (rå BPM + IR/RED) → Information (kurva mot schema & normalspann 62–82) → Kunskap (förstå mönster & ge rätt stöd)
Alla 4 perspektiv:
Sensor: Rätt tolkning i klassrumskontext (Person 1)
Kod & GitHub: Återbyggbar kunskap via README & BOM (Person 2)
MQTT & Bridge: Pålitlig realtid & brusfiltrering (Person 3)
UI & Dialog: Gemensam reflektion skapar anpassning (Person 4)
Att prata fritt om: Var och en kör sina 20–30 sekunder utifrån sin del och avslutar gemensamt.
