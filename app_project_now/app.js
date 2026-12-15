    /**
     * =========================================================================
     * CALMWAVE – APPLIKATIONSLOGIK (ITE130)
     * =========================================================================
     * Så hänger delarna ihop:
     *  - HTML skapar de 3 ytorna (diagram-canvas, fördelningskort och dialogkort).
     *  - CSS styr den lugna färgpaletten och röd/grön-staplarna.
     *  - JavaScript (denna fil) håller kurvdata, ritar diagrammet och kopplar
     *    användarhändelser till gränssnittet.
     *  - data.json innehåller ett exempel på meddelandet som Node-RED kan skicka.
     */

    // -------------------------------------------------------------------------
    // 1. KONSTANTER & STATE
    // -------------------------------------------------------------------------
    const LESSON_CONFIG = {
      subject: "Svenska",
      durationMinutes: 60, // 0 till 60 min (61 mätpunkter: index 0..60)
      lowNormal: 62,       // Nedre gräns för elevens normalspann (BPM)
      highNormal: 82       // Övre gräns för elevens normalspann (BPM)
    };

    // Applikationens samlade tillstånd
    const state = {
      patternMode: "recurring", // "recurring" (Upprepande) eller "random" (Oförutsägbart)
      minutes: Array.from({ length: 61 }, (_, i) => i), // [0, 1, 2, ..., 60]
      yesterdaySeries: [],      // 61 värden (BPM) för gårdagens lektion
      todaySeries: [],          // 61 värden (BPM) för dagens lektion
      selectedPeakKey: "yesterday", // Vilken topp som visas i dialogkortet ("yesterday" eller "today")
      reflections: {},          // Sparade reflektioner per mönster & kurva
      mqttClient: null
    };

    let pulseChart = null;

    // -------------------------------------------------------------------------
    // 2. DATAFÖRBEREDELSE FÖR DE TVÅ DEMOLÄGENA
    // -------------------------------------------------------------------------

    /** Hjälpfunktion som skapar en mjuk, naturlig pulskurva över 60 minuter */
    function buildSmoothLessonCurve(baseBpm, peakCenterMin, peakHeight, peakSpread) {
      return state.minutes.map((min) => {
        // Naturlig mjuk variation under lektionen
        const gentleWave = Math.sin(min * 0.22) * 2.2 + Math.cos(min * 0.11) * 1.5;
        // Gauss-liknande topp kring peakCenterMin
        const distance = min - peakCenterMin;
        const peakBump = peakHeight * Math.exp(-(distance * distance) / (2 * peakSpread * peakSpread));
        return Math.round((baseBpm + gentleWave + peakBump) * 10) / 10;
      });
    }

    /** Laddar kurvor och förifyllda reflektioner för valt demoläge */
    function loadPatternData(mode) {
      state.patternMode = mode;

      if (mode === "recurring") {
        // LÄGE 1: Upprepande mönster – båda toppar kring min 35–45
        state.yesterdaySeries = buildSmoothLessonCurve(72, 40, 26, 4.3); // Topp vid min 40 (98 BPM)
        state.todaySeries = buildSmoothLessonCurve(71, 41, 23, 3.8);     // Topp vid min 41 (94 BPM)

        if (!state.reflections.recurring) {
          state.reflections.recurring = {
            yesterday: {
              reason: "Tyst läsning blev för rörig när folk skrapade med stolar.",
              recovery: "Vi testade hörlurar med lugnt ljud i 10 min."
            },
            today: {
              reason: "",
              recovery: ""
            }
          };
        }
      } else {
        // LÄGE 2: Oförutsägbart mönster – Igår min 40, Idag tidigt vid min 14
        state.yesterdaySeries = buildSmoothLessonCurve(72, 40, 26, 4.3); // Topp vid min 40
        state.todaySeries = buildSmoothLessonCurve(70, 14, 21, 3.4);     // Tidig topp vid min 14 (91 BPM)

        if (!state.reflections.random) {
          state.reflections.random = {
            yesterday: {
              reason: "Tyst läsning blev för rörig när folk skrapade med stolar.",
              recovery: "Vi testade hörlurar med lugnt ljud i 10 min."
            },
            today: {
              reason: "",
              recovery: ""
            }
          };
        }
      }

      // Förvälj Igårs topp vid byte så läraren direkt ser det förifyllda exemplet
      state.selectedPeakKey = "yesterday";
    }

    /** Hittar den högsta punkten över High normal (82 BPM) i en kurva */
    function findPeakPoint(series) {
      let maxVal = -Infinity;
      let maxIdx = -1;

      series.forEach((bpm, idx) => {
        if (bpm > LESSON_CONFIG.highNormal && bpm > maxVal) {
          maxVal = bpm;
          maxIdx = idx;
        }
      });

      if (maxIdx === -1) return null;
      return { minute: maxIdx, bpm: Math.round(maxVal) };
    }

    /** Kontrollerar om Igår och Idag har ett överlappande toppfönster över High normal */
    function findOverlappingPeakWindow() {
      let startMin = null;
      let endMin = null;

      for (let m = 0; m <= LESSON_CONFIG.durationMinutes; m++) {
        const bothAbove =
          state.yesterdaySeries[m] > LESSON_CONFIG.highNormal &&
          state.todaySeries[m] > LESSON_CONFIG.highNormal;

        if (bothAbove) {
          if (startMin === null) startMin = m;
          endMin = m;
        }
      }

      // Kräv minst 3 minuters överlapp för att rita zonen "Återkommande topp här"
      if (startMin !== null && endMin - startMin >= 3) {
        return { startMin, endMin };
      }
      return null;
    }

    // -------------------------------------------------------------------------
    // 3. BERÄKNING AV PEAK-TID & RÖD/GRÖN FÖRDELNING (Del 2 i UI)
    // -------------------------------------------------------------------------

    /**
     * Räknar ut hur många minuter en kurva ligger över High normal (82 BPM),
     * andelen i procent (peakMinutes / 60) samt var under lektionen toppen sker.
     */
    function calculatePeakStats(series) {
      let peakMinutes = 0;
      let firstHalfPeak = 0;
      let secondHalfPeak = 0;

      series.forEach((bpm, minute) => {
        if (bpm > LESSON_CONFIG.highNormal) {
          peakMinutes += 1;
          if (minute < 30) firstHalfPeak += 1;
          else secondHalfPeak += 1;
        }
      });

      const peakPercentage = Math.round((peakMinutes / LESSON_CONFIG.durationMinutes) * 100);
      const calmPercentage = 100 - peakPercentage;

      let timingNote = "jämt fördelat";
      if (peakMinutes === 0) {
        timingNote = "hela lektionen inom normalspann";
      } else if (secondHalfPeak > firstHalfPeak * 1.5) {
        timingNote = "mest i andra halvan";
      } else if (firstHalfPeak > secondHalfPeak * 1.5) {
        timingNote = "mest i första halvan";
      }

      return {
        peakMinutes,
        peakPercentage,
        calmPercentage,
        timingNote
      };
    }

    /** Uppdaterar det röd/gröna jämförelsekortet för både Igår och Idag */
    function updateComparisonCard() {
      const yStats = calculatePeakStats(state.yesterdaySeries);
      const tStats = calculatePeakStats(state.todaySeries);

      // Igår
      document.getElementById("yesterdayRatioLabel").textContent = `${yStats.peakPercentage} % i topp`;
      document.getElementById("yesterdayRedBar").style.width = `${yStats.peakPercentage}%`;
      document.getElementById("yesterdayGreenBar").style.width = `${yStats.calmPercentage}%`;
      document.getElementById("yesterdaySummaryText").textContent =
        `Igår: ${yStats.peakPercentage} % i topp (${yStats.peakMinutes} av 60 min) – ${yStats.timingNote}`;

      // Idag (jämför även tidpunkten mot igår)
      const overlap = findOverlappingPeakWindow();
      let todayContext = tStats.timingNote;
      if (overlap) {
        todayContext = "liknande tidpunkt som igår";
      } else if (tStats.peakMinutes < yStats.peakMinutes) {
        todayContext = `lugnare än igår (${tStats.timingNote})`;
      }

      document.getElementById("todayRatioLabel").textContent = `${tStats.peakPercentage} % i topp`;
      document.getElementById("todayRedBar").style.width = `${tStats.peakPercentage}%`;
      document.getElementById("todayGreenBar").style.width = `${tStats.calmPercentage}%`;
      document.getElementById("todaySummaryText").textContent =
        `Idag: ${tStats.peakPercentage} % i topp (${tStats.peakMinutes} av 60 min) – ${todayContext}`;
    }

    // -------------------------------------------------------------------------
    // 4. CUSTOM CHART.JS PLUGIN
    //    Ritar: (A) Överlappande zon vid upprepande mönster,
    //           (B) Streckade High/Low normal-linjer,
    //           (C) Pratbubbla-ikoner på toppar med sparad reflektion.
    // -------------------------------------------------------------------------
    const calmWaveChartPlugin = {
      id: "calmWaveChartPlugin",

      // Ritas BAKOM kurvorna
      beforeDatasetsDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.x || !scales.y) return;

        const { left, right, top, bottom } = chartArea;
        ctx.save();

        // A) ÖVERLAPPANDE TOPPZON (visas enbart när Igår & Idag toppar samtidigt)
        const overlap = findOverlappingPeakWindow();
        if (overlap) {
          // Lägg på 2 minuters mjuk marginal runt överlappet för visuell tydlighet
          const startIdx = Math.max(0, overlap.startMin - 2);
          const endIdx = Math.min(60, overlap.endMin + 2);
          const xStart = scales.x.getPixelForValue(startIdx);
          const xEnd = scales.x.getPixelForValue(endIdx);

          ctx.fillStyle = "rgba(217, 107, 102, 0.08)";
          ctx.fillRect(xStart, top, xEnd - xStart, bottom - top);

          // Diskret etikett högst upp i zonen
          ctx.fillStyle = "#9e4f4b";
          ctx.font = "500 11px Inter, sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("Återkommande topp här", (xStart + xEnd) / 2, top + 16);
        }

        // B) STRECKADE HORISONTELLA NORMALGRÄNSER (High normal 82 & Low normal 62)
        const yHigh = scales.y.getPixelForValue(LESSON_CONFIG.highNormal);
        const yLow = scales.y.getPixelForValue(LESSON_CONFIG.lowNormal);

        ctx.strokeStyle = "#8d9691";
        ctx.lineWidth = 1.75; // Lite tjockare streckade linjer enligt önskemål
        ctx.setLineDash([6, 6]);

        ctx.beginPath();
        ctx.moveTo(left, yHigh);
        ctx.lineTo(right, yHigh);
        ctx.moveTo(left, yLow);
        ctx.lineTo(right, yLow);
        ctx.stroke();
        ctx.setLineDash([]);

        // Diskreta etiketter till vänster vid linjerna
        ctx.fillStyle = "#6c7570";
        ctx.font = "500 11px Inter, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`High normal (${LESSON_CONFIG.highNormal})`, left + 6, yHigh - 6);
        ctx.fillText(`Low normal (${LESSON_CONFIG.lowNormal})`, left + 6, yLow + 14);

        ctx.restore();
      },

      // Ritas OVANPÅ kurvorna (pratbubblor vid toppar som har sparad reflektion)
      afterDatasetsDraw(chart) {
        const { ctx, scales } = chart;
        if (!scales.x || !scales.y) return;

        const currentReflections = state.reflections[state.patternMode] || {};
        const peaksToCheck = [
          { key: "yesterday", peak: findPeakPoint(state.yesterdaySeries) },
          { key: "today", peak: findPeakPoint(state.todaySeries) }
        ];

        ctx.save();
        peaksToCheck.forEach(({ key, peak }) => {
          if (!peak) return;
          const ref = currentReflections[key];
          const hasNote = ref && (ref.reason.trim() !== "" || ref.recovery.trim() !== "");
          if (!hasNote) return;

          const x = scales.x.getPixelForValue(peak.minute);
          const y = scales.y.getPixelForValue(peak.bpm) - 20;

          // Rita en liten, ren pratbubbla ovanför toppen
          const bubbleW = 24;
          const bubbleH = 18;
          const bx = x - bubbleW / 2;
          const by = y - bubbleH / 2;

          ctx.fillStyle = key === "today" ? "#4f758b" : "#7e8782";
          ctx.beginPath();
          ctx.roundRect(bx, by, bubbleW, bubbleH, 6);
          ctx.fill();

          // Liten spets nedåt på pratbubblan
          ctx.beginPath();
          ctx.moveTo(x - 3, by + bubbleH);
          ctx.lineTo(x + 3, by + bubbleH);
          ctx.lineTo(x, by + bubbleH + 4);
          ctx.closePath();
          ctx.fill();

          // Tre små vita prickar inuti pratbubblan
          ctx.fillStyle = "#ffffff";
          [-4, 0, 4].forEach((offsetX) => {
            ctx.beginPath();
            ctx.arc(x + offsetX, by + bubbleH / 2, 1.3, 0, Math.PI * 2);
            ctx.fill();
          });
        });
        ctx.restore();
      }
    };

    // -------------------------------------------------------------------------
    // 5. CHART.JS INITIERING & SEGMENTFÄRGER (Uppförsbacke vs. Nedförsbacke)
    // -------------------------------------------------------------------------

    /** Hjälpfunktion som bygger punkt-arrays så att endast toppunkten har en klickbar markör */
    function buildPeakMarkerArrays(series) {
      const peak = findPeakPoint(series);
      const radii = series.map((_, idx) => (peak && idx === peak.minute ? 7 : 0));
      const hoverRadii = series.map((_, idx) => (peak && idx === peak.minute ? 9 : 0));
      return { radii, hoverRadii };
    }

    function initChart() {
      const ctx = document.getElementById("svenskaPulseChart").getContext("2d");
      const todayMarkers = buildPeakMarkerArrays(state.todaySeries);
      const yesterdayMarkers = buildPeakMarkerArrays(state.yesterdaySeries);

      pulseChart = new Chart(ctx, {
        type: "line",
        data: {
          labels: state.minutes,
          datasets: [
            {
              // DATASET 0: IDAG (Huvudkurva med segmentbaserad färgskiftning över 82 BPM)
              label: "Idag",
              data: [...state.todaySeries],
              borderWidth: 3,
              tension: 0.35,
              pointRadius: todayMarkers.radii,
              pointHoverRadius: todayMarkers.hoverRadii,
              pointBackgroundColor: "#d96b66",
              pointBorderColor: "#ffffff",
              pointBorderWidth: 2,
              fill: false,
              // Segment-färgning visar visuellt skillnad på uppförsbacke och nedförsbacke över High normal!
              segment: {
                borderColor: (ctx) => {
                  const y0 = ctx.p0.parsed.y;
                  const y1 = ctx.p1.parsed.y;
                  const high = LESSON_CONFIG.highNormal;

                  if (y0 > high || y1 > high) {
                    // Om pulsen stiger -> varm korall/bärnsten (trigger/uppförsbacke)
                    // Om pulsen sjunker -> lugnande salviagrön (återhämtning/nedförsbacke)
                    return y1 >= y0 ? "#d96b66" : "#6b9e83";
                  }
                  return "#4f758b"; // Lugn skifferblå inom normalspann
                }
              }
            },
            {
              // DATASET 1: IGÅR (Tunnare, diskret referenskurva)
              label: "Igår",
              data: [...state.yesterdaySeries],
              borderColor: "#b0b8b3",
              borderWidth: 1.75,
              tension: 0.35,
              pointRadius: yesterdayMarkers.radii,
              pointHoverRadius: yesterdayMarkers.hoverRadii,
              pointBackgroundColor: "#8d9691",
              pointBorderColor: "#ffffff",
              pointBorderWidth: 2,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 300 },
          interaction: {
            mode: "nearest",
            intersect: false,
            axis: "x"
          },
          // Klick på en topp i diagrammet öppnar den toppen i dialogkortet nedan
          onClick: (_, elements) => {
            if (!elements || elements.length === 0) return;
            const clicked = elements[0];
            const key = clicked.datasetIndex === 0 ? "today" : "yesterday";
            selectPeakForDialog(key);
          },
          plugins: {
            legend: { display: false }, // Vi har en ren egen legend ovanför grafen
            tooltip: {
              backgroundColor: "rgba(36, 41, 38, 0.94)",
              padding: 11,
              cornerRadius: 10,
              callbacks: {
                title: (items) => `Minut ${items[0].label} av 60`,
                label: (item) => {
                  const bpm = item.parsed.y;
                  const idx = item.dataIndex;
                  const series = item.datasetIndex === 0 ? state.todaySeries : state.yesterdaySeries;

                  // Visa tydligt om punkten ligger i uppförsbacke eller nedförsbacke över normalspann
                  let phaseText = "";
                  if (bpm > LESSON_CONFIG.highNormal && idx > 0) {
                    const prev = series[idx - 1];
                    phaseText = bpm >= prev
                      ? " · Uppförsbacke (puls stiger)"
                      : " · Nedförsbacke (återhämtning)";
                  }
                  return `${item.dataset.label}: ${bpm} BPM${phaseText}`;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: {
                color: "#6c7570",
                font: { size: 11 },
                maxRotation: 0,
                autoSkip: false,
                callback: (val) => {
                  if (val === 0) return "0 min (Begin)";
                  if (val === 60) return "60 min (End)";
                  if (val % 10 === 0) return `${val} min`;
                  return "";
                }
              }
            },
            y: {
              min: 55,
              max: 115,
              grid: { color: "rgba(229, 231, 226, 0.75)" },
              ticks: {
                stepSize: 10,
                color: "#6c7570",
                font: { size: 11 },
                callback: (value) => `${value} BPM`
              }
            }
          }
        },
        plugins: [calmWaveChartPlugin]
      });
    }

    /** Uppdaterar diagrammet när mönster växlas eller ny sensordata kommer in */
    function refreshChart() {
      if (!pulseChart) return;
      const todayMarkers = buildPeakMarkerArrays(state.todaySeries);
      const yesterdayMarkers = buildPeakMarkerArrays(state.yesterdaySeries);

      pulseChart.data.datasets[0].data = [...state.todaySeries];
      pulseChart.data.datasets[0].pointRadius = todayMarkers.radii;
      pulseChart.data.datasets[0].pointHoverRadius = todayMarkers.hoverRadii;

      pulseChart.data.datasets[1].data = [...state.yesterdaySeries];
      pulseChart.data.datasets[1].pointRadius = yesterdayMarkers.radii;
      pulseChart.data.datasets[1].pointHoverRadius = yesterdayMarkers.hoverRadii;

      pulseChart.update();
    }

    // -------------------------------------------------------------------------
    // 6. SYNK & DIALOG MELLAN LÄRARE OCH ELEV (Del 3 i UI)
    // -------------------------------------------------------------------------

    /** Väljer en topp ("yesterday" eller "today") och fyller dialogkortet med dess data */
    function selectPeakForDialog(peakKey) {
      state.selectedPeakKey = peakKey;
      const series = peakKey === "today" ? state.todaySeries : state.yesterdaySeries;
      const peak = findPeakPoint(series);
      const dayLabel = peakKey === "today" ? "Idag" : "Igår";

      const headingEl = document.getElementById("dialogPeakHeading");
      if (peak) {
        headingEl.textContent = `${dayLabel} · Topp vid min ${peak.minute} (${peak.bpm} BPM)`;
      } else {
        headingEl.textContent = `${dayLabel} · Ingen topp över normalspann`;
      }

      // Markera vald snabbknapp visuellt
      document.getElementById("btnSelectYesterdayPeak").classList.toggle("active", peakKey === "yesterday");
      document.getElementById("btnSelectTodayPeak").classList.toggle("active", peakKey === "today");

      // Hämta eventuell sparad reflektion för denna topp
      const saved = state.reflections[state.patternMode]?.[peakKey] || { reason: "", recovery: "" };
      document.getElementById("inputStudentReason").value = saved.reason;
      document.getElementById("inputJointRecovery").value = saved.recovery;
    }

    /** Sparar textfälten på vald topp och ritar ut pratbubblan i grafen */
    function saveCurrentReflection() {
      const reason = document.getElementById("inputStudentReason").value.trim();
      const recovery = document.getElementById("inputJointRecovery").value.trim();

      if (!state.reflections[state.patternMode]) {
        state.reflections[state.patternMode] = {};
      }

      state.reflections[state.patternMode][state.selectedPeakKey] = { reason, recovery };

      // Visa lugn bekräftelse bredvid knappen
      const hint = document.getElementById("reflectionSavedHint");
      hint.classList.add("visible");
      setTimeout(() => hint.classList.remove("visible"), 2600);

      // Rita om diagrammet så att pratbubblan syns direkt på toppen
      refreshChart();
    }

    // -------------------------------------------------------------------------
    // 7. SENSORFLÖDE: MOTTAGNING VIA MQTT / LIVE-SIMULERING
    // -------------------------------------------------------------------------

    /**
     * Entrypoint for both MQTT messages and the data.json test sample.
     * Accepts a direct reading or the envelope produced by the Node-RED Function:
     * { "source": "...", "receivedAt": "...", "data": { "bpm": 91, "minute": 42 } }
     */
    function onSensorMessage(payload) {
      const statusEl = document.getElementById("mqttLiveStatus");

      try {
        const message = typeof payload === "string" ? JSON.parse(payload) : payload;
        const reading = message?.data && typeof message.data === "object"
          ? message.data
          : message;
        const bpm = Number(reading?.bpm);
        const minute = Number(reading?.minute);

        if (!Number.isFinite(bpm) || !Number.isInteger(minute) || minute < 0 || minute > 60) {
          statusEl.textContent = "Ogiltigt sensorpaket: bpm måste vara ett tal och minute ett heltal mellan 0 och 60.";
          return;
        }

        // Uppdatera Idags kurva vid angiven minut
        state.todaySeries[minute] = bpm;

        // Räkna om fördelningsstapeln och rita om grafen
        updateComparisonCard();
        refreshChart();

        if (state.selectedPeakKey === "today") {
          selectPeakForDialog("today");
        }

        const source = message?.source ? ` från ${message.source}` : "";
        const receivedAt = message?.receivedAt ? ` · mottaget ${message.receivedAt}` : "";
        statusEl.textContent = `Senast mottaget: ${bpm} BPM vid minut ${minute}${source}${receivedAt}.`;
      } catch (err) {
        console.error("Fel vid tolkning av sensorpaket:", err);
        statusEl.textContent = `Kunde inte läsa sensorpaketet: ${err.message}`;
      }
    }

    /** Loads the example Node-RED message from data.json using the same handler as MQTT. */
    async function loadSampleMessage() {
      const statusEl = document.getElementById("mqttLiveStatus");
      statusEl.textContent = "Läser exempelmeddelandet från data.json...";

      try {
        const response = await fetch("./data.json");
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        onSensorMessage(await response.json());
      } catch (err) {
        console.error("Kunde inte läsa data.json:", err);
        statusEl.textContent = `Kunde inte läsa data.json: ${err.message}. Starta sidan via en lokal webbserver.`;
      }
    }

    /** Ansluter till MQTT-broker via WebSockets (MQTT.js) */
    function toggleMqttConnection() {
      const btn = document.getElementById("btnConnectMqtt");
      const statusEl = document.getElementById("mqttLiveStatus");

      if (state.mqttClient) {
        state.mqttClient.end();
        state.mqttClient = null;
        btn.textContent = "Anslut WSS";
        statusEl.textContent = "Frånkopplad från MQTT.";
        return;
      }

      const url = document.getElementById("mqttUrlInput").value.trim();
      const topic = document.getElementById("mqttTopicInput").value.trim();
      statusEl.textContent = `Ansluter till ${url}...`;

      const client = mqtt.connect(url, {
        clientId: "calmwave_" + Math.random().toString(16).slice(2, 8),
        connectTimeout: 5000
      });

      client.on("connect", () => {
        btn.textContent = "Koppla från";
        statusEl.textContent = `Ansluten till ${topic}. Väntar på pulsdata...`;
        client.subscribe(topic);
      });

      client.on("message", (_, messageBuffer) => {
        onSensorMessage(messageBuffer.toString());
      });

      client.on("error", (err) => {
        statusEl.textContent = `Anslutningsfel: ${err.message}`;
      });

      state.mqttClient = client;
    }

    // -------------------------------------------------------------------------
    // 8. HÄNDELSEKOPPLING & START
    // -------------------------------------------------------------------------
    function bindEvents() {
      // Demo-växlare: Upprepande vs. Oförutsägbart mönster
      const btnRecurring = document.getElementById("btnPatternRecurring");
      const btnRandom = document.getElementById("btnPatternRandom");

      btnRecurring.addEventListener("click", () => {
        btnRecurring.classList.add("active");
        btnRandom.classList.remove("active");
        loadPatternData("recurring");
        updateComparisonCard();
        refreshChart();
        selectPeakForDialog("yesterday");
      });

      btnRandom.addEventListener("click", () => {
        btnRandom.classList.add("active");
        btnRecurring.classList.remove("active");
        loadPatternData("random");
        updateComparisonCard();
        refreshChart();
        selectPeakForDialog("yesterday");
      });

      // Snabbval av topp i dialogkortet
      document.getElementById("btnSelectYesterdayPeak").addEventListener("click", () => {
        selectPeakForDialog("yesterday");
      });

      document.getElementById("btnSelectTodayPeak").addEventListener("click", () => {
        selectPeakForDialog("today");
      });

      // Spara reflektion
      document.getElementById("btnSaveReflection").addEventListener("click", saveCurrentReflection);

      // Diskret teknikpanel längst ner
      document.getElementById("btnConnectMqtt").addEventListener("click", toggleMqttConnection);

      document.getElementById("btnSimulatePulse").addEventListener("click", loadSampleMessage);
    }

    // Starta applikationen när sidan har laddats
    window.addEventListener("DOMContentLoaded", () => {
      loadPatternData("recurring");
      initChart();
      updateComparisonCard();
      selectPeakForDialog("yesterday");
      bindEvents();
    });
