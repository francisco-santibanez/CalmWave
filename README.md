
# ❤️ CalmWave | Projektbeskrivning


## Syfte

CalmWave är ett digitalt stödsystem som ska hjälpa lärare och vårdnadshavare att uppmärksamma ungdomar med ADHD som kan behöva extra stöd under skoldagen. 
Genom att visa förändringar i elevens kroppsliga reaktioner ska systemet göra det lättare att förstå när eleven eventuellt behöver en paus, anpassning eller extra stöd.

CalmWave ska fungera som ett hjälpmedel och inte som ett verktyg för att diagnostisera eller bedöma eleven. 

## Analys av användare och kontext

CalmWave riktar sig främst till ungdomar med ADHD. Systemets användare är lärare och vårdnadshavare som behöver kunna följa och förstå information om elevens kroppsliga reaktioner.

Elever med AHDH kan ha olika behov och reagera olika på exempelvis ljud, sociala situationer och skoluppgifter. Därför behöver CalmWave anpassas efter varje elev.

Systemet ska kunna användas för att ge lärare och vårdnadshavare bättre förståelse för elevens behov och hjälpa dem att ge stöd vid rätt tillfälle.
## Sensorer och teknik

Systemet ska använda sensorer för att samla in information om kroppens reaktioner:

///
## Pulsensor sensor MAX30102
Den sensor som vi har valt att använda heter MAX30102. Det är en optisk sensor som kan mäta hjärtfrekvens genom att använda rött och infrarött ljus. Ljuset skickas genom huden och sensorn analyserar hur ljuset absorberas av blodflödet. 

## Vi valde den här sensorn av flera anledningar. 
1. För det första har den en låg kostnad, vilket gör den lämplig för ett studentprojekt. 
2. För det andra är den enkel att integrera med vår hårdvara, en NodeMCU 1.0 (ESP-8266 Module), via I2C-kommunikation.

Den data som samlas in av sensorn skickas vidare genom systemet enligt följande flöde:
MAX30102 → NodeMCU → HTTP eller MQTT → JavaScript-dashboard

## Komplement till anhörig
Tanken är att sensordatan ska fungera som ett komplement till lärarens egna observationer, inte som en ersättning. Genom att kombinera lärarens erfarenhet med den information som visualiseras i systemet kan man få ett bättre underlag för att uppmärksamma situationer som kan behöva följas upp. 

Sensorn samlar in data, men visualiseringen hjälper användaren att omvandla data till kunskap.

<img width="1500" height="1080" alt="sensoor" src="https://github.com/user-attachments/assets/18d6608b-743d-49ca-aaf5-dcf2962e7506" />

///

## Systemet
<img width="2560" height="1920" alt="smart watch diy" src="https://github.com/user-attachments/assets/32b865e8-5061-4cd5-8bae-e60b938edddf" />  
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

## Användare och sammanhang

Den primära målgruppen är ungdomar med ADHD i skolmiljö. Eftersom ADHD påverkar individer på olika sätt har eleverna olika behov och kan reagera olika på exempelvis ljud, sociala situationer, skoluppgifter och förändringar i vardagen.

De sekundära användarna är lärare/vårdnadshavare och annan ansvarig skolperson som kan använda informationen för att bättre förstå elevens behov och de stöd vid rätt tillfälle.

## Visualisering

Systemet utgår från **en sensor** som mäter kroppens signaler (såsom puls) hos eleven och fördelar denna data till **tre rollanpassade vyer** beroende på vem som använder systemet och vilken situation personen befinner sig i:

* **Lärare (laptop/iPad):** En dashboard med graf över elevens puls över tid och en översikt över förändringar i kroppens mätvärden under skoldagen. Tydliga färgmarkeringar visar när värden avviker från elevens vanliga nivå, och notiser uppmärksammar läraren när något behöver följas upp – till exempel: *"Förändringar i elevens mätvärden har registrerat. Kontrollera om eleven behöver stöd eller en paus"*.
* **Skolelev:** En lugn, avskalad vy utan komplexa grafer eller stressande varningsmarkeringar, där sensordata som indikerar behov av återhämtning kan leda till en aktivitet som hjälper hjärnan att varva ner – såsom ett pussel eller ett flash-card.
* **Vårdnadshavare (mobil):** En mobilvy med grafer, diagram och dagöversikt baserad på dagens sensordata, med klickbara avvikelser och förklarande information som ger sammanhang över tid.

## Förväntat resultat och nytta

Genom att koppla **en sensor** till **tre separata vyer** kan samma mätdata fylla olika, kompletterande funktioner i elevens vardag:

* **För eleven:** Tidigare uppmärksamhet när stress eller överstimulering byggs upp i skolan, samt enkla verktyg (som pussel eller flash-cards) för att koppla av hjärnan utan att mötas av teknisk eller stressande information.
* **För lärare och skolpersonal:** Tydligare och snabbare signaler i klassrummet om när en elev kan behöva en paus eller riktat stöd, anpassat efter att ADHD påverkar individer på olika sätt.
* **För vårdnadshavare:** En samlad bild av hur skoldagen och olika händelser påverkar elevens mätvärden genom grafer, diagram och information i mobilen, vilket stärker kommunikationen kring elevens behov.
* **För helheten:** Ett sammanhängande stöd där samma sensordata omsätts i omedelbar handling i skolan, lugn återhämtning för eleven och överblick/sammanhang för vårdnadshavare – alltid som ett stöd för mänsklig bedömning, inte en ersättning.



