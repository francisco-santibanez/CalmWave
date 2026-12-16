Detaljerat upplägg per del (med stödord & mjuka övergångar)
### Agenda + Del 1: Sensor & Projektets syfte (Person 1)

#### Agenda (inledning): Hälsa välkommen, presentera er 4 och visa vår röda tråd i ITE130: Från sensor till kunskap (med hårdvara, Arduino, MQTT, webbgränssnitt, GitHub och demo).

#### Syfte & användare (kort): CalmWave hjälper lärare och elever med ADHD att upptäcka stress/överstimulering i tid – som ett stöd för samtal, inte en diagnos.

#### Sensor & hårdvara (MAX30102 + NodeMCU ESP-8266):
  - MAX30102 är en optisk pulssensor som använder rött och infrarött ljus genom huden.
  - Kopplas till NodeMCU via I2C (tvåvägskommunikation) med 4 kablar: SCL (klocksynk), SDA (data), 3.3V (ström) och GND (jord).
  - Sensorskydd: Visa er enkla konstruktion runt sensorn som skyddar mot omgivande ljus och rörelser i klassrummet.

#### Övergång till Person 2: "Nu har vi fått igång den fysiska signalen från sensorn via I2C. För att vår NodeMCU ska förstå signalen – och för att hela gruppen ska kunna jobba ihop med koden – tar [Person 2] över med Arduino IDE och GitHub."
---

### Del 2: Arduino IDE & Samarbete i Git/GitHub (Person 2)
#### Arduino IDE (kod till mikrokontrollern):
  - Vi använder Arduino IDE för att installera bibliotek (för MAX30102, WiFi och MQTT), kompilera och ladda upp koden till NodeMCU.
  - Grundstruktur i Arduino: setup() (körs en gång, t.ex. Serial.begin() för felsökning) och loop() (läser sensorn om och om igen).
  - Mikrokontrollern omvandlar ljussignalen till BPM och paketerar den som JSON (t.ex. {"bpm": 88}).
#### Git & GitHub (samarbete & dokumentation):
- Alla i gruppen hämtar projektet med git clone https://... och synkar ändringar med git pull.
- Vårt arbetsflöde i terminalen när vi uppdaterar kod eller dokumentation:
1. git status (se vad som ändrats)
2. git add . (förbered ändringar)
3. git commit -m "message" (spara milstolpe)
4. git push origin master (eller main – skicka upp till GitHub)

- Visa kort att vårt repo innehåller steg-för-steg-README.md, kod och BOM (Bill of Materials) så att andra kan bygga projektet.

#### Övergång till Person 3: "Nu ligger alltså vår kod dokumenterad på GitHub och snurrar på vår NodeMCU. Nästa fråga är hur pulsvärdena tar sig från armbandet till webbläsaren – det visar [Person 3] med MQTT."
---

### Del 3: Kommunikation via MQTT (Person 3)
#### Så fungerar MQTT (tre roller):
- Publisher: Den som skickar meddelanden (vår NodeMCU eller vårt testkommando i terminalen) till ett visst topic (mdu/calmwave/sensor/elev).
- Broker: Mellanhanden/"postkontoret" som tar emot och slussar vidare meddelanden (vi använder publika test.mosquitto.org eller kör lokalt på Mac med brew services start mosquitto).
- Subscriber: Den som prenumererar på samma topic (terminalfönster eller vår webbdashboard).

#### Terminaltest från kursen (visa konkret hur ni verifierar flödet):
- Lyssna (Subscriber, -v visar även topic-namnet):
mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v
- Skicka testdata (Publisher):
mosquitto_pub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -m "hello from mac"

#### Protokollbrygga till webben (viktig kursinsikt): I terminalen kör Mosquitto vanlig MQTT på port 1883, medan webbläsaren använder MQTT över WebSockets (wss://test.mosquitto.org:8081/mqtt) via MQTT.js.

#### Övergång till Person 4: "Nu har vi bevisat i terminalen att meddelanden kommer fram i realtid via MQTT. Men råa siffror och JSON-strängar hjälper ingen i ett klassrum – så [Person 4] visar nu hur vi omvandlar datan till ett lugnt gränssnitt och kör vår demo."

### Del 4: Gränssnitt (UI), Informationsdesign & Demo (Person 4)
#### Användar- och kontextanalys:
- Primära användare: Eleven (behöver lugn, avskalad vy utan tekniskt brus) och Läraren (behöver snabb överblick över lektioner och trender mitt i skoldagen).
- Konkreta designval: Mjuk färgpalett (salviagrön, skifferblå, dämpad korallröd), tydligt normalspann (62–82 BPM) samt visuell skillnad på uppförsbacke (stress stiger) och nedförsbacke (återhämtning).

#### Hur koden bygger det visuella (från kursens moduler):
- HTML + Bootstrap 5: Skapar strukturen med div, span, id, class, responsiva kort och <canvas>.
- CSS (styles.css): Sätter färger med CSS-variabler och bygger röd/grön-stapeln.
- JavaScript (app.js): Hämtar DOM-element, tolkar JSON från MQTT.js, lagrar datapunkter i Array/Object och ritar kurvor + ämnesblock på Canvas med Chart.js.

#### Demo (1 min): Visa gränssnittet live/interaktivt (ämnesöversikt/schema, växla referenskurva on/off, röd/grön tidsfördelning, varning vid stigande partier och dialogrutan där elev och lärare skriver anteckning tillsammans).

#### Övergång till Del 5: "Nu har ni sett hela kedjan från sensor till skärm. Men i ITE130 slutar det inte vid en snygg graf – målet är att skapa kunskap. Därför vill vi alla fyra dela vad kunskap betyder i just vårt projekt."
---

### Del 5: Kunskap – Alla 4 deltar (~20–30 sek per person)
Ingen läser innantill – var och en knyter an till sin del:

#### Person 1 (Från sensor till självkännedom): Sensorn mäter puls, inte känslor. Först när datan tolkas i klassrumskontexten vet vi om en topp beror på tyst läsning, ljudnivå eller rörelse – det gör tekniken till ett tryggt komplement.

#### Person 2 (Från kod & dokumentation till delbar kunskap): Genom Arduino-kod, JSON-struktur och en tydlig README.md + BOM på GitHub blir kunskapen inte fast i en persons dator, utan begriplig och möjlig för nästa studentgrupp att bygga vidare på.

#### Person 3 (Från realtid till mönster): När MQTT kopplar samman dagens mätningar med historik ser man när under skoldagen belastningen brukar komma – kunskap om tajming gör att läraren kan stötta innan det blir för mycket.

#### Person 4 (Från gränssnitt till gemensamt agerande): När lärare och elev tillsammans tittar på kurvan, ser röd/grön fördelning och skriver vad som fick kurvan att vända neråt skapas ny, konkret kunskap om vilka anpassningar (t.ex. hörlurar eller paus) som faktiskt fungerar för just den eleven.
