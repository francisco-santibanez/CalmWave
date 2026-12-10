
# ❤️ CalmWave | Projektbeskrivning


## Syfte

CalmWave är ett digitalt stödsystem som ska hjälpa lärare och vårdnadshavare att uppmärksamma ungdomar med ADHD som kan behöva extra stöd under skoldagen. 
Genom att visa förändringar i elevens kroppsliga reaktioner ska systemet göra det lättare att förstå när eleven eventuellt behöver en paus, anpassning eller extra stöd.

CalmWave ska fungera som ett hjälpmedel och inte som ett verktyg för att diagnostisera eller bedöma eleven. 

## Analys av användare och kontext

CalmWave riktar sig främst till ungdomar med ADHD. Systemets användare är lärare och vårdnadshavare som behöver kunna följa och förstå information om elevens kroppsliga reaktioner.

Elever med AHDH kan ha olika behov och reagera olika på exempelvis ljud, sociala situationer och skoluppgifter. Därför behöver CalmWave anpassas efter varje elev.

Systemet ska kunna användas för att ge lärare och vårdnadshavare bättre förståelse för elevens behov och hjälpa dem att ge stöd vid rätt tillfälle.
<br><br>

## Pulssensor MAX30102
Den sensor som vi har valt att använda heter MAX30102. Det är en optisk sensor som kan mäta hjärtfrekvens genom att använda rött och infrarött ljus. Ljuset skickas genom huden och sensorn analyserar hur ljuset absorberas av blodflödet. 

### Vi valde den här sensorn av flera anledningar. 
1. För det första har den en låg kostnad, vilket gör den lämplig för ett studentprojekt. 
2. För det andra är den enkel att integrera med vår hårdvara, en NodeMCU 1.0 (ESP-8266 Module), via I2C-kommunikation.

- Den data som samlas in av sensorn skickas vidare genom systemet enligt följande flöde:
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

Ur ett **informationsdesignperspektiv** handlar visualiseringen i CalmWave om att omvandla rå sensordata till begriplig, kontextanpassad information med tydlig hierarki och låg kognitiv belastning. Systemet utgår från **en sensor** som fångar upp kroppens mätvärden (såsom puls) och fördelar samma data i **tre rollanpassade vyer**:

* **Lärare (laptop/iPad):** Dashboard med pulsgraf över tid, dagsöversikt, tydliga färgmarkeringar vid avvikelser från elevens normalnivå samt notiser för uppföljning – t.ex.: *"Förändringar i elevens mätvärden har registrerat. Kontrollera om eleven behöver stöd eller en paus"*.
* **Skolelev:** Avskalad och lugn vy utan komplexa grafer eller stressande varningsmarkeringar, där behov av återhämtning möts med en enkel aktivitet som hjälper hjärnan att koppla av – såsom ett pussel eller ett flash-card.
* **Vårdnadshavare (mobil):** Mobilvy med grafer, diagram och dagöversikt över skoldagen, klickbara avvikelser och förklarande information som skapar sammanhang.

<br><br>
## Från sensor till kunskap  
CalmWave ska hjälpa lärare och vårdnadshavare att få en bättre förståelse för när och i vilka situationer en elev kan behöva stöd under skoldagen. Kunskapen skapas genom att sensordata bearbetas och visualiseras, för att sedan tolkas tillsammmans med lärarens observationer och elevens egna upplevelser.

Målet är även att använda tidigare insamlad data för att upptäcka återkommande mönster och kunna förutse när under skoldagen en elev kan behöva extra stöd.  
Erfarenheterna ska även kunna bidra till en gemensam kunskapsgrund som kan användas för att stödja andra elever.  
<br>

**Hur data blir till kunskap**  
- **Sensor & data:** Pulssensorn MAX30102 samlar in mätvärden som används för att beräkna elevens puls. Dessa värden är grunden för systemets information, men berättar inte i sig hur eleven mår.
- **Information:** Appen visar pulsen över tid och jämför den med elevens vanliga nivåer. Genom grafer, markeringar och översikter blir det lättare att upptäcka förändringar och återkommande mönster.
- **Tolkning & sammanhang:** Läraren följer upp förändringarna genom egna observationer och samtal med eleven. Informationen kan då kopplas till exempel en skoluppgift, ljudmiljön eller en social situation.
- **Kunskap om elevens behov:** När informationen sätts i sitt sammanhang kan den bidra till förståelse för vilka situationer eleven upplever som påfrestande och när en paus, anpassning eller extra stöd kan behövas.
- **Förutse möjliga tödbehov:** Genom att analysera elevens data över flera skoldagar vill vi kunna identifiera tidpunkter och situationer då pulsen brukar öka. Tillsammans med tidigare observationer om elevens upplevelser kan dessa mönster ge en indikation på när extra stöd kan behöva planeras i förväg.
- **Uppföljning:** Genom att följa upp hur eleven upplever olika stödinsatser kan lärare och elev få bättre förståelse för vad som hjälper i olika situationer.
<br>

**Återanvändning av kunskapen**  
Kunskapen ska även kunna tas till vara för att stödja andra elever. Genom att sammanställa erfarenheter från flera situationer och elever kan skolan bygga upp en gemensam kunskapsgrund om behov och möjliga stödinsatser. 

*Denna kunskapsgrund kan innehålla:*
- Återkommande situationer som olika elever beskriver som påfrestande.
- Tidpunkter och aktivitet då förändringar i puls brukar förekomma.
- Möster i sensordata som kan vara värdefulla att kolla upp.
- Anpassningar och stödinsatser som elever har upplevt som hjälpsamma.
- Erfarenheter av hur stöd kan planeras och erbjudas i förväg.

Tidigare erfarenheter kan på så sätt ge lärare en grund för att föreslå stöd för andra elever i liknande situationer. Lärdomarna behöver sammanställas så att enskilda elever inte kan identifieras och alltid anpassas efter den nya elevens behov och egna upplevelser.  
<br>

**Vad kunskapen innebär för CalmWave**  
Kunskapen i CalmWave är en växande förståelse för elevers behov och hur stöd kan utformas.

*Sytemet ska bidra till att:*
- Uppmärksamma situationer som kan behöva följas upp.
- Förtydliga tidpunkter under skoldagen som en elevs puls brukar gå upp.
- Ge underlag för att förutse möjliga stödbehov och planera stöd i förväg.
- Ge ett bättre underlag för samtal med elever.
- Stödja individuella anpassningar under skoldagen.
- Ta vara på vad erfarenheter som kan hjälpa andra elever.

En förändring i puls kan ha många olika orsaker. CalmWave kan därför inte på egen hand avgöra hur en elev mår, ställa en diagnos eller bestämma vilka åtgärder som behövs. Förutsägelser utifrån tidigare data ska ses som indikationer att följa upp, eftersom ett återkommande pulsmönster inte säkert innebär att eleven behöver stöd vid nästa tillfälle. Samma pulsmönter kan också betyda olika saker för olika elever.  

<br><br>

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


