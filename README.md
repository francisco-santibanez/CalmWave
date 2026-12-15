# ❤️ CalmWave | Projektbeskrivning

## Syfte

CalmWave är ett digitalt stödsystem som ska hjälpa lärare att uppmärksamma elever med ADHD som kan behöva extra stöd under skoldagen. Genom att visa förändringar i elevens kroppsliga reaktioner ska systemet göra det lättare att förstå när eleven eventuellt behöver en paus, anpassning eller extra stöd.

CalmWave ska fungera som ett hjälpmedel och inte som ett verktyg för att diagnostisera eller bedöma eleven.

## Analys av användare och kontext

CalmWave riktar sig främst till ungdomar med ADHD. Systemets användare är lärare och elever.

Elever med ADHD kan ha olika behov och reagera olika på exempelvis ljud, sociala situationer och skoluppgifter. Därför behöver CalmWave anpassas efter varje elev.

Systemet ska hjälpa läraren att uppmärksamma elevens behov och ge eleven möjlighet att själv kommunicera när hen behöver stöd.

## Pulssensor MAX30102

Den sensor som vi har valt att använda heter MAX30102. Det är en optisk sensor som kan mäta hjärtfrekvens genom att använda rött och infrarött ljus. Ljuset skickas genom huden och sensorn analyserar hur ljuset absorberas av blodflödet.

### Varför vi valde sensorn

1. Den har en låg kostnad, vilket gör den lämplig för ett studentprojekt.
2. Den är enkel att integrera med vår hårdvara, NodeMCU 1.0 (ESP-8266 Module), via I2C-kommunikation.

### Dataflöde

MAX30102 → NodeMCU → HTTP eller MQTT → JavaScript-dashboard

### Komplement till anhörig
Tanken är att sensordatan ska fungera som ett komplement till lärarens egna observationer, inte som en ersättning. Genom att kombinera lärarens erfarenhet med den information som visualiseras i systemet kan man få ett bättre underlag för att uppmärksamma situationer som kan behöva följas upp. 

Sensorn samlar in data, men visualiseringen hjälper användaren att omvandla data till kunskap.


<img width="447" height="447" alt="images (1) copy" src="https://github.com/user-attachments/assets/e39d4e18-307c-41ca-b194-199bc4de2ba4" />
<img width="550" height="439" alt="Light_source" src="https://github.com/user-attachments/assets/f5d97981-e5e6-492a-bc66-0b2b2d2237b9" />

<br><br>

## Systemet
<img width="1000" height="1000" alt="smart watch diy" src="https://github.com/user-attachments/assets/32b865e8-5061-4cd5-8bae-e60b938edddf" />  
<br><br>  

CalmWave ska bestå av ett sensorarmband/smartklocka som eleven bär under skoldagen, samt en tillhörande app. Armbandet ska samla in kroppsliga mätvärden som sedan presenteras i appen.

**Systemets funktion:**

1. Armbandet samlar in mätvärden under skoldagen.
2. Informationen överförs till appen och jämförs med elevens vanliga nivåer.
3. Vid avvikande mätvärden kan läraren få en notis.
4. Läraren följer upp med eleven för att undersöka om en paus, anpassning eller annat stöd behövs.
5. Eleven kan också få hjälp genom appen i form av tips, mindre spel eller genom att be läraren om hjälp.

Systemet är tänkt ska ge ett underlag för samtal och stöd. Det kan inte avgöra hur eleven mår eller vilken åtgärd som behövs.  
<br><br>

## Visualisering

Ur ett informationsdesignperspektiv handlar visualiseringen i CalmWave om att omvandla rå sensordata till begriplig och kontextanpassad information med tydlig hierarki och låg kognitiv belastning.

Systemet utgår från en sensor som mäter elevens puls och presenterar samma grunddata i två rollanpassade gränssnitt.

### Lärare (laptop/iPad)

- Dashboard med pulsgraf över tid.
- Dagsöversikt över elevens mätvärden.
- Tydliga markeringar vid förändringar från elevens vanliga nivåer.
- Notiser som uppmärksammar förändringar som kan behöva följas upp.
- Möjlighet att kommunicera med eleven via chatt.
- Översikt över elever som kan behöva extra uppmärksamhet.

### Elev (mobil)

- En lugn och avskalad vy.
- Möjlighet att se sitt eget diagram.
- Diagrammet kopplas till elevens skolschema.
- Enkla aktiviteter som pussel och flashcards.
- Chattfunktion för att kontakta läraren.
- Möjlighet att själv uppmärksamma och kommunicera sina behov.

<br><br>
## Från sensor till kunskap

CalmWave ska hjälpa läraren och eleven att få en bättre förståelse för när och i vilka situationer eleven kan behöva stöd under skoldagen.

Kunskapen skapas genom att sensordata bearbetas och visualiseras för att sedan tolkas tillsammans med lärarens observationer och elevens egna upplevelser.

Målet är även att använda tidigare insamlad data för att upptäcka återkommande mönster och undersöka när under skoldagen eleven eventuellt kan behöva extra stöd.
<br>

### Hur data blir till kunskap

- **Sensor och data:** Pulssensorn MAX30102 samlar in mätvärden som används för att beräkna elevens puls.
- **Information:** Appen visar pulsen över tid och jämför den med elevens vanliga nivåer.
- **Tolkning och sammanhang:** Läraren kombinerar informationen med egna observationer och samtal med eleven.
- **Kunskap om elevens behov:** Informationen kan bidra till förståelse för vilka situationer eleven kan behöva stöd i.
- **Förutse möjliga stödbehov:** Tidigare data kan användas för att identifiera återkommande mönster och möjliga tidpunkter för stöd.
- **Uppföljning:** Läraren och eleven följer upp om de valda stödinsatserna fungerar.

### Återanvändning av kunskap

Erfarenheter från CalmWave kan sammanställas anonymiserat för att bidra till en gemensam kunskapsgrund om möjliga stödinsatser.

Denna kunskapsgrund kan innehålla:

- Återkommande situationer som elever beskriver som påfrestande.
- Tidpunkter och aktiviteter då förändringar i puls förekommer.
- Mönster i sensordata som kan vara värdefulla att undersöka.
- Anpassningar och stödinsatser som elever har upplevt som hjälpsamma.

Erfarenheterna ska sammanställas så att enskilda elever inte kan identifieras. Stödinsatser ska alltid anpassas efter den enskilda elevens behov och upplevelser.

### Vad kunskapen innebär för CalmWave

Systemet ska bidra till att:

- Uppmärksamma situationer som kan behöva följas upp.
- Förtydliga tidpunkter under skoldagen då elevens puls brukar förändras.
- Ge underlag för att planera möjliga stödinsatser.
- Skapa bättre förutsättningar för samtal mellan lärare och elev.
- Stödja individuella anpassningar under skoldagen.
- Öka elevens delaktighet i sitt eget stöd.

En förändring i puls kan ha många olika orsaker. CalmWave kan därför inte på egen hand avgöra hur en elev mår, ställa en diagnos eller bestämma vilka åtgärder som behövs. Förutsägelser utifrån tidigare data ska ses som indikationer som behöver följas upp.

```
1. SENSOR
   MAX30102 mäter elevens puls.
          ↓
2. DATA
   Pulsdata samlas in och skickas till CalmWave.
          ↓
3. BEARBETNING
   Datan organiseras och jämförs över tid.
          ↓
4. VISUALISERING
   Diagram visar förändringar och återkommande mönster.
          ↓
5. TOLKNING
   Läraren kombinerar informationen med observationer
   och elevens egna upplevelser.
          ↓
6. KUNSKAP
   Man får en bättre förståelse för vilka situationer
   eleven kan behöva extra stöd i.
          ↓
7. STÖDINSATSER
   Läraren testar anpassningar, exempelvis pauser
   eller en lugnare arbetsmiljö.
          ↓
8. UTVÄRDERING
   Man följer upp om eleven upplever att stödet hjälper.
          ↓
9. ÅTERANVÄNDNING
   Anonymiserade erfarenheter och kunskaper kan
   användas för att testa stödinsatser med andra elever.
          ↓
10. NY KUNSKAP
    Resultaten utvärderas och bidrar till att
    utveckla framtida stödinsatser.

Från steg 10 tillbaka till steg 5 visar det att kunskapen hela tiden kan utvecklas genom nya erfarenheter.
```



## Tidsplan – CalmWave

| Datum | Aktivitet | Milstolpe / Leverans |
| :--- | :--- | :--- |
| **7 dec** | Planera projektet och fördela arbetsuppgifter | |
| **8 dec** | Samla in inspiration och undersöka möjliga visualiseringar | |
| **9 dec** | Diskutera projektets funktioner och bestämma vad dashboarden ska innehålla | Bestämt innehåll |
| **10 dec** | Välja och bestämma visualisering | |
| **11 dec** | Skapa skiss av CalmWave dashboard | |
| **12 dec** | Utveckla prototypen | |
| **13 dec** | Förbättra design och visualisering | Sensorerna kommer |
| **14 dec** | Färdigställa projektet och dokumentationen. Börja arbete med sensorerna | |
| **15 dec** | Kontrollera och göra sista ändringar | |
| **16 dec** | Slutkontroll och färdigställande | |
| **17 dec** | Presentation av CalmWave | Slutpresentation |


## Förväntat resultat och nytta

Med **en sensor** kopplad till **tre informationsdesignade vyer** får varje roll information och stöd anpassat efter sin situation:

* **Elev:** Tidigare stöd vid stress eller överstimulering och lugnande verktyg (pussel/flash-cards) utan tekniskt brus.
* **Lärare/skola:** Tydligare och snabbare signaler om behov av paus eller stöd i klassrummet vid individuella ADHD-behov.
* **Vårdnadshavare:** Bättre överblick och förståelse för hur skoldagen påverkar mätvärdena, som stöd för dialog och sammanhang.
* **Helhet:** En brygga mellan fysiologisk mätdata och mänsklig bedömning – där rätt information i rätt form underlättar stöd i rätt tid.


