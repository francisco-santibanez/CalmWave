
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

Systemet ska använda sensorer för att samla in information om kropppens reaktioner:

- Pulssensor: mäter hjärtfrekvensen.
- HRV: undersöker variation mellan hjärtslagen.
- Rörelsesensor: registerar fysisk aktivitet för att ge mer sammanhang till mätningarna.
- EDA-sensor: kan mäta förändringar i hudens elektriska aktivitet.

Genom att kombinera olika mätvärden kan systemet uppmärksamma förändringar som eventuellt kan vara kopplade till stress eller överbelastning. Mätvärden kan däremot inte ensamma avgöra vad eleven känner.
<br><br>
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

## Visualisering och information

Informationen från sensorerna ska visas i en digital dashboard som är anpassad för lärare. 

Dashboarden ska innehålla:

- En graf som visar elevens puls över tid.
- En översikt över förändringar i kroppens mätvärden under skoldagen.
- Tydlig färgmarkeringar när värden avviker från elevens vanliga nivå.
- Notiser som uppmärksammar läraren på förändringar som kan behöva följas upp.

Exempel på en notis kan vara: "Förändringar i elevens mätvärden har registrerat. Kontrollera om eleven behöver stöd eller en paus".

## Från data till kunskap

Genom att omvandla sensordata till tydliga grafer och information kan CalmWave hjälpa lärare att upptäcka mönster och förändringar över tid. Informationen kan användas som ett underlag för samtal med eleven och för att förstå vilka situationer som eventuellt kan innebära ett större behov av stöd.

Systemet ska ta hänsyn till att varje elev är individuell. Därför ska mätvärden jämföras med elevens egna vanliga nivåer istället för att använda samma gränsvärden för alla.

## Teknisk utveckling

Vi kommer att undersöka vilka sensorer som passar bäst för projektet och hur de kan kopplas till en digital visualisering med JavaScript.

