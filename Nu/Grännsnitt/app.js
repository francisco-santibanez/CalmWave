/**
 * ============================================================
 * JAVASCRIPT-FILENS ANSVAR (app.js)
 * ============================================================
 * HTML = struktur (vad som finns på sidan)
 * CSS  = utseende (färger, luft, typsnitt)
 * JS   = beteende (data, beräkningar, diagram, klick, MQTT)
 *
 * Den här filen:
 * 1) Skapar exempeldata för "Igår" och "Idag" (BPM över en skoldag).
 * 2) Ritar diagrammet med Chart.js.
 * 3) Ritar färgade ämnesblock i bakgrunden (bakom kurvan).
 * 4) Räknar ut röd/grön fördelning (minuter över/under normalspann).
 * 5) Hittar röda stigande partier och visar ett tydligt meddelande.
 * 6) Hanterar klick/toggles (mönster, visa/dölj Igår, reflektion).
 * 7) Hämtar live-BPM från lokal bridge (mosquitto_sub mot port 1883).
 *    Samma grundidé som index3_template.html: topic -> BPM -> myData.
 */

// ------------------------------------------------------------
// 1) KONFIGURATION (enkla värden som är lätta att ändra)
// ------------------------------------------------------------
const CONFIG = {
  // Normalspann för elevens puls (exempelvärden för demo)
  lowNormal: 62,
  highNormal: 82,

  // Skoldagen i minuter (08:15-14:35 = 380 min), med en punkt per minut.
  startMinuteOfDay: 8 * 60 + 15, // 08:15
  endMinuteOfDay: 14 * 60 + 35,  // 14:35
  stepMinutes: 1
};

// Ämnen/raster under dagen (används både till bakgrundsblock och etiketter).
// Färgerna är ljusa så att kurvan (huvudfokus) syns tydligt.
const SUBJECTS = [
  { name: "Matematik", start: "08:15", end: "09:15", color: "rgba(214, 228, 245, 0.55)" },
  { name: "Rast",      start: "09:15", end: "09:35", color: "rgba(235, 237, 234, 0.45)", isBreak: true },
  { name: "Svenska",   start: "09:35", end: "10:35", color: "rgba(250, 232, 201, 0.55)" },
  { name: "Rast",      start: "10:35", end: "10:45", color: "rgba(235, 237, 234, 0.45)", isBreak: true },
  { name: "Engelska",  start: "10:45", end: "11:35", color: "rgba(225, 214, 244, 0.55)" },
  { name: "Lunch",     start: "11:35", end: "12:25", color: "rgba(235, 237, 234, 0.45)", isBreak: true },
  { name: "SO",        start: "12:25", end: "13:25", color: "rgba(213, 236, 220, 0.55)" },
  { name: "Rast",      start: "13:25", end: "13:35", color: "rgba(235, 237, 234, 0.45)", isBreak: true },
  { name: "Idrott",    start: "13:35", end: "14:35", color: "rgba(252, 226, 214, 0.55)" }
];

// ------------------------------------------------------------
// 2) STATE (programmets minne)
// ------------------------------------------------------------
const state = {
  patternMode: "recurring",      // "recurring" eller "random"
  showYesterday: true,           // styr om jämförelsekurvan visas
  labels: [],                    // klockslag för x-axeln (demo) eller live-etiketter
  minuteOfDayPoints: [],         // minut-tal för varje punkt (används för ämnesblock)
  yesterdaySeries: [],           // BPM-värden för Igår (demo)
  todaySeries: [],               // BPM-värden för Idag (demo/live)
  selectedPeakKey: "yesterday",  // vilken topp som är vald i dialogen
  reflections: {},               // sparade anteckningar per mönster/topp
  chart: null,

  // Live-läge (mosquitto_sub 1883 -> lokal bridge -> denna sida)
  liveMode: false,
  liveSeries: [],       // vårt "myData" (senaste 20 BPM-värdena)
  liveLabels: [],
  liveMinutePoints: [],
  liveChartIndex: -1,

  // Lokal bridge (HTTP i stället för WebSocket)
  bridgeUrl: "http://127.0.0.1:8787/api/latest",
  bridgeStartedAt: null,
  bridgeSnapshot: null,
  lastAppliedSeq: 0,
  liveFeedActive: false,
  liveFeedTimer: null
};

const MAX_LIVE_POINTS = 20; // samma som maxDataPoints i index3_template.html
const LIVE_POLL_MS = 1000;

// ------------------------------------------------------------
// 3) HJÄLPFUNKTIONER (små byggstenar)
// ------------------------------------------------------------
function timeToMinutes(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

// Skapar en mjuk kurva med en "topp" (puckel). 
// base = normalnivå, peakCenter = tid för topp, peakHeight = hur hög toppen är.
function buildDaySeries({ base, peakCenter, peakHeight, peakWidth, extraBumps = [] }) {
  return state.minuteOfDayPoints.map((minuteOfDay, index) => {
    // Liten naturlig variation så kurvan inte blir helt rak.
    const gentleWave = Math.sin(index * 0.35) * 1.8 + Math.cos(index * 0.17) * 1.1;

    // Huvudtopp (gauss-liknande kurva)
    const distance = minuteOfDay - peakCenter;
    const mainPeak = peakHeight * Math.exp(-(distance * distance) / (2 * peakWidth * peakWidth));

    // Extra små toppar (används för "oförutsägbart" läge)
    let extra = 0;
    extraBumps.forEach((bump) => {
      const d = minuteOfDay - bump.center;
      extra += bump.height * Math.exp(-(d * d) / (2 * bump.width * bump.width));
    });

    // Avrunda till 1 decimal för snygg visning
    return Math.round((base + gentleWave + mainPeak + extra) * 10) / 10;
  });
}

function getSubjectForMinute(minuteOfDay) {
  return SUBJECTS.find((s) => minuteOfDay >= timeToMinutes(s.start) && minuteOfDay < timeToMinutes(s.end)) || null;
}

function getSubjectNameForMinute(minuteOfDay) {
  const subject = getSubjectForMinute(minuteOfDay);
  return subject ? subject.name : "Utanför schemat";
}

// ------------------------------------------------------------
// 4) SKAPA TIDPUNKTER (x-axel) + DEMODATA
// ------------------------------------------------------------
function buildTimeAxis() {
  state.labels = [];
  state.minuteOfDayPoints = [];
  const now = new Date();
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const liveEndMinute = state.liveMode ? currentMinute + 5 : CONFIG.endMinuteOfDay;
  const endMinute = Math.max(CONFIG.endMinuteOfDay, liveEndMinute);
  for (let t = CONFIG.startMinuteOfDay; t <= endMinute; t += CONFIG.stepMinutes) {
    state.minuteOfDayPoints.push(t);
    state.labels.push(minutesToTime(t));
  }
}

function loadPatternData(mode) {
  state.patternMode = mode;

  if (mode === "recurring") {
    // UPPREPANDE: både Igår och Idag får topp vid Svenska (ca 10:10-10:20).
    state.yesterdaySeries = buildDaySeries({
      base: 72,
      peakCenter: timeToMinutes("10:10"),
      peakHeight: 24,
      peakWidth: 18
    });
    state.todaySeries = buildDaySeries({
      base: 71,
      peakCenter: timeToMinutes("10:15"),
      peakHeight: 21,
      peakWidth: 16
    });

    // Förifylld exempelreflektion (visar hur funktionen kan användas)
    if (!state.reflections.recurring) {
      state.reflections.recurring = {
        yesterday: {
          reason: "Tyst läsning blev rörig när flera pratade samtidigt.",
          recovery: "Vi tog en kort paus och använde hörlurar i 10 minuter."
        },
        today: { reason: "", recovery: "" }
      };
    }
  } else {
    // OFÖRUTSÄGBART: Igår topp på Svenska, Idag tydlig topp tidigare (Matematik).
    state.yesterdaySeries = buildDaySeries({
      base: 72,
      peakCenter: timeToMinutes("10:10"),
      peakHeight: 24,
      peakWidth: 18
    });
    state.todaySeries = buildDaySeries({
      base: 70,
      peakCenter: timeToMinutes("08:45"),
      peakHeight: 20,
      peakWidth: 14,
      extraBumps: [
        { center: timeToMinutes("13:50"), height: 10, width: 12 } // liten topp på Idrott
      ]
    });

    if (!state.reflections.random) {
      state.reflections.random = {
        yesterday: {
          reason: "Tyst läsning blev rörig när flera pratade samtidigt.",
          recovery: "Vi tog en kort paus och använde hörlurar i 10 minuter."
        },
        today: { reason: "", recovery: "" }
      };
    }
  }

  // När man byter läge väljer vi Igårs topp som start (så dialogen har innehåll).
  state.selectedPeakKey = "yesterday";
}

// ------------------------------------------------------------
// 5) BERÄKNINGAR (toppar, röd/grön fördelning, stigande partier)
// ------------------------------------------------------------
function findPeakPoint(series) {
  // Hittar högsta värdet som ligger över normalspannet.
  const isLiveSeries = state.liveMode && series === state.liveSeries;
  const labels = isLiveSeries ? state.liveLabels : state.labels;
  const minutePoints = isLiveSeries ? state.liveMinutePoints : state.minuteOfDayPoints;
  let maxValue = -Infinity;
  let maxIndex = -1;

  series.forEach((value, index) => {
    if (value > CONFIG.highNormal && value > maxValue) {
      maxValue = value;
      maxIndex = index;
    }
  });

  if (maxIndex === -1) return null;

  const minuteOfDay = minutePoints[maxIndex];
  return {
    index: maxIndex,
    chartIndex: maxIndex,
    bpm: Math.round(maxValue),
    time: labels[maxIndex],
    minuteOfDay,
    subject: getSubjectNameForMinute(minuteOfDay)
  };
}

function calculateDistribution(series) {
  // Räknar hur många mätpunkter som är över normalspannet.
  // I demo-läge motsvarar varje punkt ungefär CONFIG.stepMinutes minuter.
  // I live-läge visar vi andel av mottagna mätningar (enkelt och tydligt).
  if (!series.length) {
    return { totalMinutes: 0, minutesOver: 0, minutesWithin: 0, percentOver: 0, percentWithin: 100, timingNote: "ingen data ännu" };
  }

  let pointsOver = 0;
  let firstHalfOver = 0;
  let secondHalfOver = 0;
  const midpoint = Math.floor(series.length / 2);

  series.forEach((bpm, index) => {
    if (bpm > CONFIG.highNormal) {
      pointsOver++;
      if (index < midpoint) firstHalfOver++;
      else secondHalfOver++;
    }
  });

  const totalPoints = series.length;
  const totalMinutes = state.liveMode ? totalPoints : Math.max(0, (totalPoints - 1) * CONFIG.stepMinutes);
  const minutesOver = state.liveMode ? pointsOver : pointsOver * CONFIG.stepMinutes;
  const minutesWithin = Math.max(0, totalMinutes - minutesOver);
  const percentOver = Math.round((pointsOver / totalPoints) * 100);
  const percentWithin = 100 - percentOver;

  let timingNote = "jämnt fördelat";
  if (pointsOver === 0) timingNote = state.liveMode ? "inga värden över gränsen ännu" : "hela perioden inom normalspann";
  else if (secondHalfOver > firstHalfOver * 1.5) timingNote = "mest i andra halvan";
  else if (firstHalfOver > secondHalfOver * 1.5) timingNote = "mest i första halvan";

  return { totalMinutes, minutesOver, minutesWithin, percentOver, percentWithin, timingNote };
}

// Hittar "röda stigande partier": segment där värdet är över gränsen och pulsen stiger.
function findRisingRedSegments(series) {
  const isLiveSeries = state.liveMode && series === state.liveSeries;
  const labels = isLiveSeries ? state.liveLabels : state.labels;
  const minutePoints = isLiveSeries ? state.liveMinutePoints : state.minuteOfDayPoints;
  const segments = [];
  let current = null;

  for (let i = 1; i < series.length; i++) {
    const prev = series[i - 1];
    const curr = series[i];
    const isOver = prev > CONFIG.highNormal || curr > CONFIG.highNormal;
    const isRising = curr > prev; // uppförsbacke

    if (isOver && isRising) {
      if (!current) {
        current = {
          startIndex: i - 1,
          endIndex: i,
          peakBpm: Math.max(prev, curr)
        };
      } else {
        current.endIndex = i;
        current.peakBpm = Math.max(current.peakBpm, curr);
      }
    } else if (current) {
      segments.push(current);
      current = null;
    }
  }
  if (current) segments.push(current);

  // Lägg på läsbar info (tid + ämne)
  return segments.map((seg) => {
    const startMinute = minutePoints[seg.startIndex];
    const endMinute = minutePoints[seg.endIndex];
    return {
      ...seg,
      startTime: labels[seg.startIndex],
      endTime: labels[seg.endIndex],
      subject: getSubjectNameForMinute(endMinute) || getSubjectNameForMinute(startMinute),
      peakBpm: Math.round(seg.peakBpm)
    };
  });
}

// ------------------------------------------------------------
// 6) UPPDATERA UI (text, staplar, meddelanden)
// ------------------------------------------------------------
function updateComparisonCard() {
  const y = calculateDistribution(state.yesterdaySeries);
  const t = calculateDistribution(state.liveMode ? state.liveSeries : state.todaySeries);

  // Igår
  document.getElementById("yesterdayRatioLabel").textContent = `${y.percentOver} % i topp`;
  document.getElementById("yesterdayRedBar").style.width = `${y.percentOver}%`;
  document.getElementById("yesterdayGreenBar").style.width = `${y.percentWithin}%`;
  document.getElementById("yesterdaySummaryText").textContent =
    state.liveMode
      ? "Igår är dold i live-läge (för att fokusera på realtidsvärdena)."
      : `Igår: ${y.percentOver} % över normalspann (${y.minutesOver} av ${y.totalMinutes} min) – ${y.timingNote}.`;

  // Idag
  document.getElementById("todayRatioLabel").textContent = `${t.percentOver} % i topp`;
  document.getElementById("todayRedBar").style.width = `${t.percentOver}%`;
  document.getElementById("todayGreenBar").style.width = `${t.percentWithin}%`;

  if (state.liveMode) {
    const total = t.totalMinutes; // i live-läge = antal mätningar
    document.getElementById("todaySummaryText").textContent =
      total === 0
        ? "Väntar på live-data... mätningar över normalspann visas här."
        : `Live: ${t.percentOver} % av de senaste ${total} mätningarna är över ${CONFIG.highNormal} BPM (${t.minutesOver} av ${total}) – ${t.timingNote}.`;
    return;
  }

  let compareNote = t.timingNote;
  if (t.minutesOver < y.minutesOver) compareNote = `${t.timingNote}, lugnare än igår`;
  if (t.minutesOver > y.minutesOver) compareNote = `${t.timingNote}, mer tid i topp än igår`;

  document.getElementById("todaySummaryText").textContent =
    `Idag: ${t.percentOver} % över normalspann (${t.minutesOver} av ${t.totalMinutes} min) – ${compareNote}.`;
}

function updateRisingAlert() {
  const alertBox = document.getElementById("risingAlert");
  const alertText = document.getElementById("risingAlertText");
  const segments = findRisingRedSegments(state.liveMode ? state.liveSeries : state.todaySeries);

  if (segments.length === 0) {
    alertBox.classList.add("cw-alert-muted");
    alertText.textContent = "Inga tydliga röda stigande partier just nu. Kurvan ligger mest inom eller nära normalspannet.";
    return;
  }

  alertBox.classList.remove("cw-alert-muted");

  // Visa alla röda stigande partier så läraren snabbt får överblick.
  const parts = segments.map((seg) => `${seg.subject} ${seg.startTime}–${seg.endTime} (upp till ca ${seg.peakBpm} BPM)`);
  alertText.textContent = `Upptäckta uppgångar över ${CONFIG.highNormal} BPM: ${parts.join(" · ")}.`;
}

// ------------------------------------------------------------
// 7) DIALOG / REFLEKTION
// ------------------------------------------------------------
function selectPeakForDialog(peakKey) {
  state.selectedPeakKey = peakKey;
  const series = peakKey === "today"
    ? (state.liveMode ? state.liveSeries : state.todaySeries)
    : state.yesterdaySeries;
  const peak = findPeakPoint(series);
  const dayLabel = peakKey === "today" ? "Idag" : "Igår";
  const heading = document.getElementById("dialogPeakHeading");

  if (peak) {
    heading.textContent = `${dayLabel} · Topp vid ${peak.time} (${peak.bpm} BPM, ${peak.subject})`;
  } else {
    heading.textContent = `${dayLabel} · Ingen topp över normalspann`;
  }

  // Visa aktiv knapp
  document.getElementById("btnSelectYesterdayPeak").classList.toggle("active", peakKey === "yesterday");
  document.getElementById("btnSelectTodayPeak").classList.toggle("active", peakKey === "today");

  // Ladda sparad text (om den finns)
  const saved = state.reflections[state.patternMode]?.[peakKey] || { reason: "", recovery: "" };
  document.getElementById("inputStudentReason").value = saved.reason;
  document.getElementById("inputJointRecovery").value = saved.recovery;
}

function saveCurrentReflection() {
  const reason = document.getElementById("inputStudentReason").value.trim();
  const recovery = document.getElementById("inputJointRecovery").value.trim();

  if (!state.reflections[state.patternMode]) state.reflections[state.patternMode] = {};
  state.reflections[state.patternMode][state.selectedPeakKey] = { reason, recovery };

  const hint = document.getElementById("reflectionSavedHint");
  hint.classList.add("visible");
  setTimeout(() => hint.classList.remove("visible"), 2200);

  // Rita om diagrammet så att en ev. markering/pratbubbla uppdateras.
  if (state.chart) state.chart.update();
}

// ------------------------------------------------------------
// 8) CHART.JS: PLUGIN FÖR BAKGRUND (ämnesblock + normalspann)
// ------------------------------------------------------------
// En plugin är en liten "tilläggsfunktion" till Chart.js.
// Här använder vi den för att rita färgade ämnesblock bakom kurvan.
const calmWaveBackgroundPlugin = {
  id: "calmWaveBackgroundPlugin",
  beforeDraw(chart, _args, pluginOptions) {
    const { ctx, chartArea, scales } = chart;
    if (!chartArea || !scales.x || !scales.y) return;

    const { left, right, top, bottom } = chartArea;
    const subjects = pluginOptions.subjects || [];
    const highNormal = pluginOptions.highNormal;
    const lowNormal = pluginOptions.lowNormal;
    const liveMode = pluginOptions.liveMode;
    const liveSeries = pluginOptions.liveSeries || [];
    const liveIndex = pluginOptions.liveIndex;

    ctx.save();

    // A) Dagsplanen ligger på egen tidsrad; live-kurvan får bara aktuell ämnesfärg.
    if (liveMode) {
      const now = new Date();
      const currentMinute = now.getHours() * 60 + now.getMinutes();
      const currentSubject = subjects.find((subject) =>
        currentMinute >= timeToMinutes(subject.start) && currentMinute < timeToMinutes(subject.end)
      );
      ctx.fillStyle = currentSubject ? currentSubject.color : "rgba(79, 117, 139, 0.035)";
      ctx.fillRect(left, top, right - left, bottom - top);
      ctx.fillStyle = "rgba(74, 84, 79, 0.78)";
      ctx.font = "500 11px Inter, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(currentSubject ? `Live · ${currentSubject.name}` : "Live · utanför schemat", left + 6, top + 14);
    } else {
      subjects.forEach((subject) => {
        const startIndex = pluginOptions.minuteToIndex(subject.start);
        const endIndex = pluginOptions.minuteToIndex(subject.end);
        if (startIndex === null || endIndex === null) return;

        const x1 = scales.x.getPixelForValue(startIndex);
        const x2 = scales.x.getPixelForValue(endIndex);
        ctx.fillStyle = subject.color;
        ctx.fillRect(x1, top, x2 - x1, bottom - top);

        if (!subject.isBreak) {
          ctx.fillStyle = "rgba(74, 84, 79, 0.78)";
          ctx.font = "500 11px Inter, sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(subject.name, x1 + 6, top + 14);
        }
      });
    }

    // B) Ljus linje för normalspann (hjälplinjer)
    const yHigh = scales.y.getPixelForValue(highNormal);
    const yLow = scales.y.getPixelForValue(lowNormal);

    // Mild bakgrundsmarkering mellan low/high (gör normalområdet lättare att läsa)
    ctx.fillStyle = "rgba(107, 158, 131, 0.05)";
    ctx.fillRect(left, yHigh, right - left, yLow - yHigh);

    // Streckade gränslinjer
    ctx.strokeStyle = "rgba(120, 130, 125, 0.8)";
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(left, yHigh);
    ctx.lineTo(right, yHigh);
    ctx.moveTo(left, yLow);
    ctx.lineTo(right, yLow);
    ctx.stroke();
    ctx.setLineDash([]);

    // Etiketter på linjerna
    ctx.fillStyle = "rgba(90, 98, 94, 0.9)";
    ctx.font = "500 11px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`High normal (${highNormal})`, left + 6, yHigh - 6);
    ctx.fillText(`Low normal (${lowNormal})`, left + 6, yLow + 14);

    // C) Live-markör för senaste värdet + riktning (upp/ner)
    if (liveMode && liveSeries.length > 0 && Number.isInteger(liveIndex) && liveIndex >= 0) {
      const lastIndex = liveSeries.length - 1;
      const lastValue = Number(liveSeries[lastIndex]);
      if (Number.isFinite(lastValue)) {
        const x = scales.x.getPixelForValue(liveIndex);
        const y = scales.y.getPixelForValue(lastValue);

        // Vertikal "Nu"-linje
        ctx.strokeStyle = "rgba(217, 107, 102, 0.35)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
        ctx.setLineDash([]);

        // Punkt på senaste värdet
        ctx.fillStyle = "#d96b66";
        ctx.beginPath();
        ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Etikett med BPM
        const prev = lastIndex > 0 ? Number(liveSeries[lastIndex - 1]) : null;
        const delta = (prev !== null && Number.isFinite(prev)) ? (lastValue - prev) : 0;
        const trend = delta > 0.5 ? "stigande" : delta < -0.5 ? "sjunkande" : "stabil";
        const trendSymbol = delta > 0.5 ? "↑" : delta < -0.5 ? "↓" : "→";
        const label = `Nu ${Math.round(lastValue)} BPM ${trendSymbol} ${trend}`;

        ctx.font = "600 11px Inter, sans-serif";
        const textWidth = ctx.measureText(label).width;
        const boxW = textWidth + 14;
        const boxH = 22;
        const boxX = Math.min(Math.max(left + 8, x - boxW - 10), right - boxW - 8);
        const boxY = Math.max(top + 8, y - 30);

        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.strokeStyle = "rgba(217, 107, 102, 0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#7a3f3c";
        ctx.textAlign = "left";
        ctx.fillText(label, boxX + 7, boxY + 14);
      }
    }

    ctx.restore();
  }
};

// Plugin för små pratbubblor vid toppar som har sparad reflektion.
const calmWaveReflectionPlugin = {
  id: "calmWaveReflectionPlugin",
  afterDatasetsDraw(chart) {
    const { ctx, scales } = chart;
    if (!scales.x || !scales.y) return;

    const mode = state.patternMode;
    const refs = state.reflections[mode] || {};
    const peaks = [
      { key: "yesterday", peak: findPeakPoint(state.yesterdaySeries) },
      { key: "today", peak: findPeakPoint(state.liveMode ? state.liveSeries : state.todaySeries) }
    ];

    peaks.forEach(({ key, peak }) => {
      const ref = refs[key];
      const hasNote = ref && (ref.reason.trim() !== "" || ref.recovery.trim() !== "");
      if (!peak || !hasNote) return;

      const x = scales.x.getPixelForValue(peak.chartIndex ?? peak.index);
      const y = scales.y.getPixelForValue(peak.bpm) - 18;
      const w = 22;
      const h = 16;
      const left = x - w / 2;
      const top = y - h / 2;

      ctx.save();
      ctx.fillStyle = key === "today" ? "#4f758b" : "#7e8782";
      ctx.beginPath();
      ctx.roundRect(left, top, w, h, 5);
      ctx.fill();
      // liten "spets"
      ctx.beginPath();
      ctx.moveTo(x - 3, top + h);
      ctx.lineTo(x + 3, top + h);
      ctx.lineTo(x, top + h + 4);
      ctx.closePath();
      ctx.fill();

      // tre prickar
      ctx.fillStyle = "#fff";
      [-4, 0, 4].forEach((dx) => {
        ctx.beginPath();
        ctx.arc(x + dx, y, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    });
  }
};

function minuteToChartIndex(timeStr) {
  const minute = timeToMinutes(timeStr);
  const idx = state.minuteOfDayPoints.indexOf(minute);
  if (idx !== -1) return idx;

  // Om exakt punkt saknas: välj närmaste punkt (enkel fallback).
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  state.minuteOfDayPoints.forEach((m, i) => {
    const d = Math.abs(m - minute);
    if (d < nearestDistance) {
      nearestDistance = d;
      nearestIndex = i;
    }
  });
  return nearestIndex;
}

// ------------------------------------------------------------
// 9) SKAPA / UPPDATERA DIAGRAMMET
// ------------------------------------------------------------
function buildChart() {
  const ctx = document.getElementById("pulseChart").getContext("2d");
  const scheduleLabels = new Set(["08:15", "09:35", "10:45", "12:25", "13:35", "14:35"]);
  const getChartLabels = () => state.liveMode && state.liveLabels.length > 0
    ? state.liveLabels
    : state.labels;

  state.chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: state.labels,
      datasets: [
        {
          label: "Idag",
          data: [...state.todaySeries],
          borderColor: "#4f758b", // basfärg (segment färgar över/under)
          borderWidth: 2.5,
          tension: 0.3,
          pointRadius: 4,
          pointHoverRadius: 5,
          pointBackgroundColor: "#4f758b",
          pointBorderColor: "#ffffff",
          pointBorderWidth: 1.5,
          fill: false,
          // Viktigt: färga linjen olika beroende på om pulsen stiger/sjunker över gränsen.
          segment: {
            borderColor: (ctx) => {
              const prev = ctx.p0.parsed.y;
              const curr = ctx.p1.parsed.y;
              const over = prev > CONFIG.highNormal || curr > CONFIG.highNormal;
              if (!over) return "#4f758b";         // normalt läge
              return curr >= prev ? "#d96b66" : "#6b9e83"; // upp = röd, ner = grön
            }
          }
        },
        {
          label: "Igår",
          data: [...state.yesterdaySeries],
          borderColor: "#b7bfba",
          borderWidth: 2,
          borderDash: [5, 5],
          tension: 0.35,
          pointRadius: 0,
          pointHoverRadius: 2,
          fill: false,
          hidden: !state.showYesterday // styrs av toggle-knappen
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 0 },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false }, // vi har egen förklaring i HTML
        tooltip: {
          callbacks: {
            title: (items) => {
              const i = items[0].dataIndex;
              if (state.liveMode && state.liveLabels.length > 0) return `Tid: ${state.liveLabels[i]}`;
              const minute = state.minuteOfDayPoints[i];
              const subject = getSubjectNameForMinute(minute);
              return `${state.labels[i]} · ${subject}`;
            },
            label: (item) => `${item.dataset.label}: ${item.parsed.y} BPM`
          }
        },
        // Inställningar till vår bakgrunds-plugin
        calmWaveBackgroundPlugin: {
          subjects: SUBJECTS,
          highNormal: CONFIG.highNormal,
          lowNormal: CONFIG.lowNormal,
          minuteToIndex: minuteToChartIndex,
          liveIndex: state.liveChartIndex
        }
      },
      scales: {
        x: {
          ticks: {
            color: "#6c7570",
            autoSkip: false,
            maxRotation: 0,
            callback: (value) => {
              const index = Number(value);
              const label = getChartLabels()[index];
              if (state.liveMode && state.liveLabels.length > 0) {
                return index % 5 === 0 || index === getChartLabels().length - 1
                  ? label
                  : "";
              }
              return scheduleLabels.has(label) || index === state.labels.length - 1
                ? label
                : "";
            }
          },
          grid: {
            color: (context) => context.index % (state.liveMode && state.liveLabels.length > 0 ? 5 : 30) === 0
              ? "rgba(36, 41, 38, 0.12)"
              : "transparent",
            lineWidth: 1
          },
          title: { display: true, text: "Tid under skoldagen", color: "#6c7570" }
        },
        y: {
          suggestedMin: 55,
          suggestedMax: 110,
          ticks: { color: "#6c7570" },
          grid: { color: "rgba(36, 41, 38, 0.14)", lineWidth: 1 },
          title: { display: true, text: "BPM (puls)", color: "#6c7570" }
        }
      },
      // Klick på diagrammet: välj närmaste topp (Igår eller Idag)
      onClick: (_event, elements) => {
        if (!elements.length) return;
        // Om användaren klickar nära en punkt, använd den dataseten.
        const datasetIndex = elements[0].datasetIndex;
        state.selectedPeakKey = datasetIndex === 0 ? "today" : "yesterday";
        selectPeakForDialog(state.selectedPeakKey);
      }
    },
    plugins: [calmWaveBackgroundPlugin, calmWaveReflectionPlugin]
  });
}

function refreshChart() {
  if (!state.chart) return;

  const hasLiveSamples = state.liveMode && state.liveLabels.length > 0;
  const chartLabels = hasLiveSamples ? state.liveLabels : state.labels;
  const chartSeries = hasLiveSamples ? state.liveSeries : state.todaySeries;
  state.chart.data.labels = [...chartLabels];
  state.chart.data.datasets[0].data = [...chartSeries];
  state.chart.data.datasets[1].data = [...state.yesterdaySeries];
  state.chart.data.datasets[1].hidden = !state.showYesterday || state.liveMode;

  // Visa alla punkter tydligt (som i index3_template.html), men markera senaste extra tydligt.
  const lastIndex = hasLiveSamples ? state.liveChartIndex : state.todaySeries.length - 1;
  const pointRadius = chartSeries.map((_, i) => (i === lastIndex ? 8 : 4));
  const hoverRadius = chartSeries.map((_, i) => (i === lastIndex ? 10 : 6));
  const pointColors = chartSeries.map((_, i) => {
    if (i === lastIndex) return "#d96b66"; // nuvarande punkt
    return "#4f758b";
  });

  state.chart.data.datasets[0].pointRadius = pointRadius;
  state.chart.data.datasets[0].pointHoverRadius = hoverRadius;
  state.chart.data.datasets[0].pointBackgroundColor = pointColors;
  state.chart.data.datasets[0].pointBorderColor = "#ffffff";
  state.chart.data.datasets[0].pointBorderWidth = 1.5;

  // Uppdatera plugin-inställningar (om config ändras)
  state.chart.options.plugins.calmWaveBackgroundPlugin.subjects = SUBJECTS;
  state.chart.options.plugins.calmWaveBackgroundPlugin.liveMode = state.liveMode;
  state.chart.options.plugins.calmWaveBackgroundPlugin.liveSeries = state.liveSeries;
  state.chart.options.plugins.calmWaveBackgroundPlugin.liveIndex = hasLiveSamples ? state.liveChartIndex : -1;
  state.chart.options.scales.x.title.text = hasLiveSamples
    ? "Senaste BPM-mätningar"
    : "Tid under skoldagen";

  // Auto-zoom i live-läge så små förändringar i BPM syns bättre.
  if (state.liveMode && state.liveSeries.length > 0) {
    const values = state.liveSeries.filter(v => Number.isFinite(v));
    const min = Math.min(...values);
    const max = Math.max(...values);
    const padding = 8;
    const suggestedMin = Math.max(30, Math.min(55, Math.floor(min - padding)));
    const suggestedMax = Math.min(200, Math.max(110, Math.ceil(max + padding)));
    state.chart.options.scales.y.suggestedMin = suggestedMin;
    state.chart.options.scales.y.suggestedMax = Math.max(suggestedMax, suggestedMin + 20);
  } else {
    state.chart.options.scales.y.suggestedMin = 55;
    state.chart.options.scales.y.suggestedMax = 110;
  }

  state.chart.update('none');
}

// ------------------------------------------------------------
// 10) UI-KOPPLINGAR (knappar, toggles)
// ------------------------------------------------------------
function bindUI() {
  const btnRecurring = document.getElementById("btnPatternRecurring");
  const btnRandom = document.getElementById("btnPatternRandom");
  const btnLive = document.getElementById("btnLiveMode");
  const toggleYesterday = document.getElementById("toggleYesterday");

  btnRecurring.addEventListener("click", () => {
    setPatternMode("recurring");
  });

  btnRandom.addEventListener("click", () => {
    setPatternMode("random");
  });

  // "Live" återupptar flödet efter att ett demoläge har valts.
  if (btnLive) {
    btnLive.addEventListener("click", () => {
      btnRecurring.classList.remove("active");
      btnRandom.classList.remove("active");
      btnLive.classList.add("active");
      resetToLiveMode();
      startLiveFeed();
    });
  }

  toggleYesterday.addEventListener("change", (e) => {
    state.showYesterday = e.target.checked;
    refreshChart();
  });

  document.getElementById("btnSelectYesterdayPeak").addEventListener("click", () => selectPeakForDialog("yesterday"));
  document.getElementById("btnSelectTodayPeak").addEventListener("click", () => selectPeakForDialog("today"));
  document.getElementById("btnSaveReflection").addEventListener("click", saveCurrentReflection);

  // MQTT / demo (ingen anslutningsknapp behövs – sidan ansluter automatiskt)
  const simulateBtn = document.getElementById("btnSimulatePulse");
  if (simulateBtn) simulateBtn.addEventListener("click", simulateFromDataJson);
}

function setPatternMode(mode) {
  pauseLiveFeed(); // demoläget ska inte skrivas över av nya mätningar
  state.liveMode = false;
  state.liveSeries = [];
  state.liveLabels = [];
  state.liveMinutePoints = [];
  state.liveChartIndex = -1;
  state.showYesterday = true;
  buildTimeAxis();
  loadPatternData(mode);

  // Uppdatera aktiv knapp visuellt
  document.getElementById("btnPatternRecurring").classList.toggle("active", mode === "recurring");
  document.getElementById("btnPatternRandom").classList.toggle("active", mode === "random");
  const btnLive = document.getElementById("btnLiveMode");
  if (btnLive) btnLive.classList.remove("active");
  const toggleYesterday = document.getElementById("toggleYesterday");
  if (toggleYesterday) {
    toggleYesterday.checked = true;
    toggleYesterday.disabled = false;
  }

  // Uppdatera alla delar av UI:t
  updateComparisonCard();
  updateRisingAlert();
  selectPeakForDialog("yesterday");
  refreshChart();
}

// ------------------------------------------------------------
// 11) LIVE-DATA – mosquitto_sub (1883) -> lokal bridge -> sidan
// ------------------------------------------------------------
// index3_template.html visar grundidéen: topic -> JSON -> reading.bpm
// -> myData (20 punkter) -> pulseChart.update().
//
// Här används INGEN WebSocket/mqtt.js i webbläsaren. I stället kör
// server.js kommandot:
//   mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v
// och lägger varje meddelande i en JSON-snapshot som vi hämtar via
// vanlig HTTP (/api/latest). Vi stoppar BPM-värdena i vårt "myData"
// (state.liveSeries) och uppdaterar samma UI som förut.
function setMqttStatus(text) {
  const el = document.getElementById("mqttLiveStatus");
  if (el) el.textContent = text;
  const tech = document.getElementById("mqttTechStatus");
  if (tech) tech.textContent = `Status: ${text}`;
}

function setMqttConnectionBadge(mode, label) {
  const badge = document.getElementById("mqttConnectionBadge");
  if (!badge) return;
  badge.className = `cw-badge ${mode}`;
  badge.textContent = label;
}

function updateMqttDisplays({ url, topic, broker } = {}) {
  if (topic) {
    const t1 = document.getElementById("mqttTopicDisplay");
    const t2 = document.getElementById("mqttTopicDisplayFooter");
    const input = document.getElementById("mqttTopicInput");
    if (t1) t1.textContent = topic;
    if (t2) t2.textContent = topic;
    if (input && !input.value) input.value = topic;
  }
  if (url) {
    const bridge = document.getElementById("mqttBrokerDisplay");
    const bridgeInline = document.getElementById("cwBridgeDisplay");
    const input = document.getElementById("mqttUrlInput");
    if (bridge) bridge.textContent = url;
    if (bridgeInline) bridgeInline.textContent = url;
    if (input && !input.value) input.value = url;
  }
  if (broker) {
    const bInline = document.getElementById("mqttBrokerDisplayInline");
    if (bInline) bInline.textContent = broker;
  }
}

function updateLastPayloadPreview(text) {
  const el = document.getElementById("mqttLastPayload");
  if (!el) return;
  const compact = String(text).replace(/\s+/g, " ").trim();
  el.textContent = compact.length > 140 ? `${compact.slice(0, 140)}…` : compact;
}

function setStatText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function isNumber(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value));
}

function formatFinger(value) {
  if (value === true) return "Ja";
  if (value === false) return "Nej";
  return "--";
}

// "HH:MM:SS" -> minut-tal (används för ämnesblocken i diagrammet).
function timeLabelToMinutePoint(label) {
  const parts = String(label || "").split(":").map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) return null;
  return parts[0] * 60 + parts[1] + (parts[2] || 0) / 60;
}

function updateLiveBpmUI(bpm) {
  const bpmEl = document.getElementById("mqttLastBpm");
  if (bpmEl) bpmEl.textContent = Number.isFinite(bpm) ? `${Math.round(bpm)} BPM` : "--";
}

function recordIncomingMessage() {
  const timeEl = document.getElementById("mqttLastMessageTime");
  if (timeEl) {
    timeEl.textContent = new Date().toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }
  const countEl = document.getElementById("mqttMessageCount");
  if (countEl) {
    const current = Number(countEl.textContent || "0");
    countEl.textContent = String((Number.isFinite(current) ? current : 0) + 1);
  }
}

function extractBpmFromPayload(payloadText) {
  // Försök tolka JSON. Om det inte är JSON, tolka som ett tal.
  let parsed;
  try {
    parsed = JSON.parse(payloadText);
  } catch {
    const numeric = Number(payloadText);
    return Number.isFinite(numeric) ? numeric : NaN;
  }

  // Stöd några vanliga format:
  // { "bpm": 75 }
  // { "data": { "bpm": 75 } }
  // { "pulse": 75 }
  // NodeMCU/Max30102 (vår .ino): {"bpm":72.3,"avgBpm":74,...}
  if (parsed && typeof parsed === "object") {
    const bpm = Number(parsed.bpm);
    if (Number.isFinite(bpm) && bpm > 0) return bpm;

    const avgBpm = Number(parsed.avgBpm);
    if (Number.isFinite(avgBpm) && avgBpm > 0) return avgBpm;

    if (parsed.data && Number.isFinite(Number(parsed.data.bpm)) && Number(parsed.data.bpm) > 0) return Number(parsed.data.bpm);
    if (Number.isFinite(Number(parsed.pulse)) && Number(parsed.pulse) > 0) return Number(parsed.pulse);
  }
  return NaN;
}

// Nollställ diagrammet till live-läge (används av init, "Live"-knappen
// och när bridge-servern har startats om).
function resetToLiveMode() {
  state.liveMode = true;
  state.liveSeries = [];
  state.liveLabels = [];
  state.liveMinutePoints = [];
  state.liveChartIndex = -1;
  state.lastAppliedSeq = 0;
  state.showYesterday = false;
  buildTimeAxis();
  state.todaySeries = Array(state.labels.length).fill(null);
  state.yesterdaySeries = [];

  // I live-läge är jämförelsekurvan för "igår" förvirrande.
  const toggleYesterday = document.getElementById("toggleYesterday");
  if (toggleYesterday) {
    toggleYesterday.checked = false;
    toggleYesterday.disabled = true;
  }

  updateComparisonCard();
  updateRisingAlert();
  selectPeakForDialog("today");
  refreshChart();
}

function ensureLiveMode() {
  if (!state.liveMode) resetToLiveMode();
}

// Lägg till en mätpunkt i vårt "myData" utan att rita om direkt.
function appendLivePoint(bpm, timeLabel, minutePoint) {
  const rounded = Math.round(bpm);
  // Brusvärden (t.ex. 1.1 BPM) ska inte ritas som 30 BPM.
  if (rounded < 30 || rounded > 200) return;
  ensureLiveMode();
  const safeBpm = rounded;
  const now = new Date();
  state.liveSeries.push(safeBpm);
  state.liveLabels.push(timeLabel || now.toLocaleTimeString("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }));
  const fallbackMinute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  state.liveMinutePoints.push(isNumber(minutePoint) ? Number(minutePoint) : fallbackMinute);

  // Behåll de senaste 20 mätningarna – samma som maxDataPoints i template:n.
  if (state.liveSeries.length > MAX_LIVE_POINTS) {
    state.liveSeries = state.liveSeries.slice(-MAX_LIVE_POINTS);
    state.liveLabels = state.liveLabels.slice(-MAX_LIVE_POINTS);
    state.liveMinutePoints = state.liveMinutePoints.slice(-MAX_LIVE_POINTS);
  }
  state.liveChartIndex = state.liveSeries.length - 1;
}

function redrawLiveViews() {
  updateComparisonCard();
  updateRisingAlert();
  refreshChart();
  if (state.selectedPeakKey === "today") selectPeakForDialog("today");
}

function pushLiveBpmToTodaySeries(bpm, timeLabel, minutePoint) {
  if (!Number.isFinite(bpm) || bpm <= 0) return;
  appendLivePoint(bpm, timeLabel, minutePoint);
  redrawLiveViews();
}

// Uppdatera rutorna i live-panelen med fälten från senaste meddelandet.
function updateStatsFromSnapshot(snapshot) {
  const min = isNumber(snapshot.minBpm) ? Number(snapshot.minBpm) : 30;
  const max = isNumber(snapshot.maxBpm) ? Number(snapshot.maxBpm) : 200;
  const validBpm = (value) => isNumber(value) && Number(value) >= min && Number(value) <= max;

  setStatText("mqttLastBpm", validBpm(snapshot.lastBpm) ? `${Math.round(snapshot.lastBpm)} BPM` : "--");
  setStatText("mqttAvgBpm", validBpm(snapshot.lastAvgBpm) ? `${Math.round(snapshot.lastAvgBpm)} BPM` : "--");
  setStatText("mqttMessageCount", String(snapshot.messageCount || 0));
  setStatText("mqttLastMessageTime", snapshot.lastReceivedTime || "Ingen data ännu");
  setStatText("mqttSpo2", isNumber(snapshot.lastSpo2) ? `${snapshot.lastSpo2} %` : "--");
  setStatText("mqttFinger", formatFinger(snapshot.lastFinger));
  setStatText("mqttIr", isNumber(snapshot.lastIr) ? String(Math.round(snapshot.lastIr)) : "--");
  setStatText("mqttRed", isNumber(snapshot.lastRed) ? String(Math.round(snapshot.lastRed)) : "--");
  if (snapshot.lastPayload != null) updateLastPayloadPreview(snapshot.lastPayload);
}

// Stoppa in bridge-serverns punkter i vårt "myData".
// seq gör att samma meddelande inte läggs till två gånger när vi pollar.
function applyBridgeSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object") return;
  state.bridgeSnapshot = snapshot;

  updateMqttDisplays({ url: state.bridgeUrl, topic: snapshot.topic, broker: snapshot.broker });
  updateStatsFromSnapshot(snapshot);

  if (snapshot.connected) {
    const label = snapshot.messageCount > 0 ? "mosquitto_sub ansluten" : "mosquitto_sub körs";
    setMqttConnectionBadge("cw-badge-connected", label);
  } else {
    setMqttConnectionBadge("cw-badge-disconnected", "Ej ansluten");
  }
  setMqttStatus(snapshot.status || "Väntar på data från mosquitto_sub …");

  // Om bridge-servern startades om: börja med en tom punktlista.
  if (snapshot.startedAt && state.bridgeStartedAt && snapshot.startedAt !== state.bridgeStartedAt) {
    state.liveSeries = [];
    state.liveLabels = [];
    state.liveMinutePoints = [];
    state.liveChartIndex = -1;
    state.lastAppliedSeq = 0;
  }
  state.bridgeStartedAt = snapshot.startedAt || state.bridgeStartedAt;

  // Demoläge: uppdatera siffrorna men skriv inte över diagrammet.
  if (!state.liveMode) return;

  const points = Array.isArray(snapshot.points) ? snapshot.points : [];
  const newPoints = points.filter((p) => p && isNumber(p.seq) && Number(p.seq) > state.lastAppliedSeq);
  if (!newPoints.length) return;

  newPoints.forEach((p) => {
    const bpm = Number(p.bpm);
    if (!Number.isFinite(bpm) || bpm <= 0) return;
    appendLivePoint(bpm, p.time, timeLabelToMinutePoint(p.time));
    state.lastAppliedSeq = Number(p.seq);
  });
  redrawLiveViews();
}

// Hämtar /api/latest med vanlig HTTP. Ingen WebSocket eller mqtt.js.
function pollBridge() {
  if (!state.liveFeedActive || !state.bridgeUrl) return;

  fetch(state.bridgeUrl, { cache: "no-store" })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((snapshot) => {
      if (state.liveFeedActive) applyBridgeSnapshot(snapshot);
    })
    .catch((error) => {
      if (!state.liveFeedActive) return;
      setMqttConnectionBadge("cw-badge-disconnected", "Bridge saknas");
      setMqttStatus(`Kan inte läsa live-datan (${error.message}). Starta bridge med: node server.js (den kör: mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v)`);
    })
    .finally(() => {
      if (state.liveFeedActive) {
        state.liveFeedTimer = setTimeout(pollBridge, LIVE_POLL_MS);
      }
    });
}

function pauseLiveFeed() {
  state.liveFeedActive = false;
  if (state.liveFeedTimer) {
    clearTimeout(state.liveFeedTimer);
    state.liveFeedTimer = null;
  }
  setMqttConnectionBadge("cw-badge-disconnected", "Pausad (demo)");
  setMqttStatus("Demoläge – live-flödet är pausat. Klicka på Live för att återuppta.");
}

function startLiveFeed() {
  const urlInput = document.getElementById("mqttUrlInput");
  const topicInput = document.getElementById("mqttTopicInput");
  state.bridgeUrl = (urlInput?.value || "").trim() || "http://127.0.0.1:8787/api/latest";
  const topic = (topicInput?.value || "").trim() || "mdu/calmwave/sensor/elev";

  if (state.liveFeedTimer) clearTimeout(state.liveFeedTimer);
  state.liveFeedActive = true;
  state.liveFeedTimer = null;

  updateMqttDisplays({
    url: state.bridgeUrl,
    topic,
    broker: "test.mosquitto.org:1883 (mosquitto_sub)"
  });
  setMqttConnectionBadge("cw-badge-connecting", "Ansluter...");
  setMqttStatus(`Startar: mosquitto_sub -h test.mosquitto.org -p 1883 -t ${topic} -v (via lokal bridge)`);
  pollBridge();
}

// ------------------------------------------------------------
// 12) SIMULERING VIA data.json (enkel testknapp)
// ------------------------------------------------------------
// Den här funktionen läser data.json (samma format som Node-RED-exemplet)
// och använder BPM-värdet för att uppdatera diagrammet.
async function simulateFromDataJson() {
  try {
    setMqttStatus("Läser data.json ...");
    const res = await fetch("./data.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    const bpm = extractBpmFromPayload(JSON.stringify(json));
    if (!Number.isFinite(bpm)) {
      setMqttStatus("data.json lästes, men innehöll inget giltigt BPM-värde.");
      return;
    }

    pushLiveBpmToTodaySeries(bpm);
    updateLiveBpmUI(bpm);
    recordIncomingMessage();
    setMqttStatus(`Testdata inläst från data.json: BPM ${Math.round(bpm)}.`);
  } catch (error) {
    // Om filen öppnas via file:// kan fetch blockeras i vissa webbläsare.
    setMqttStatus(`Kunde inte läsa data.json (${error.message}). Tips: kör sidan via node server.js på http://localhost:8787.`);
  }
}

// ------------------------------------------------------------
// 13) START (körs när sidan laddats)
// ------------------------------------------------------------
function init() {
  // Starta direkt i live-läge för sensor-test (tydligare än demodata).
  bindUI();                 // koppla knappar/toggles
  buildChart();             // rita tom live-graf
  resetToLiveMode();        // sätt live-läge och uppdatera alla delar av UI:t

  setMqttConnectionBadge("cw-badge-connecting", "Ansluter (mosquitto_sub)");
  setMqttStatus("Ansluter via: mosquitto_sub -h test.mosquitto.org -p 1883 -t mdu/calmwave/sensor/elev -v");

  // Auto-anslut: hämta mosquitto_sub-datan från den lokala bridge:n.
  startLiveFeed();
}

// Kör init när DOM:en är redo.
document.addEventListener("DOMContentLoaded", init);
