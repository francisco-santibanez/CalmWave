import { students, activitySchedule, getNextReading, createSensorPayload } from "./pulseSimulator.js";
import { createContextChart } from "./chartConfig.js";

const dashboardRoot = document.querySelector("#dashboard-root");
const dashboardContent = document.querySelector("#dashboard-content");
const studentPicker = document.querySelector("#student-picker");
const dashboardDate = document.querySelector("#dashboard-date");
const MEASUREMENT_INTERVAL_MS = 10 * 60 * 1000;
const SIGNAL_TIMEOUT_MS = 15 * 60 * 1000;
const MQTT_TOPIC = "mdu/calmwave/sensor/elev";
const MQTT_URL = "wss://test.mosquitto.org:8081/mqtt";
const SENSOR_STUDENT_ID = "CW-04";
const MAX_LIVE_READINGS = 20;
const myData = [];

const state = {
  selectedStudentId: SENSOR_STUDENT_ID,
  activeActivityId: activitySchedule[0].id,
  measurements: [],
  followedUp: new Set(),
  mqttStatus: "Ansluter till sensorn…",
};

let activeChart = null;

const formatClockTime = (date) =>
  new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit" }).format(date);

const formatDate = (date) =>
  new Intl.DateTimeFormat("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);

const getActiveActivity = () =>
  activitySchedule.find((activity) => activity.id === state.activeActivityId) ??
  activitySchedule[0];

const getActivityAt = (date) => {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const toMinutes = (time) => {
    const [hours, mins] = time.split(":").map(Number);
    return hours * 60 + mins;
  };

  return activitySchedule.find((activity) => {
    const [start, end] = activity.time.split("–");
    return minutes >= toMinutes(start) && minutes < toMinutes(end);
  });
};

const getStudent = () =>
  students.find((student) => student.id === state.selectedStudentId) ?? students[0];

const getStudentMeasurements = (student) =>
  state.measurements.filter((measurement) => measurement.studentId === student.id);

const seedMeasurementHistory = () => {
  students.forEach((student) => {
    if (student.id === SENSOR_STUDENT_ID) return;

    student.history.forEach((bpm, index) => {
      const minutesFromLatest = (student.history.length - index - 1) * 10;
      const timestamp = new Date(student.lastReadingAt.getTime() - minutesFromLatest * 60_000);
      const activity = getActivityAt(timestamp) ?? getActiveActivity();
      state.measurements.push({
        studentId: student.id,
        bpm,
        timestamp,
        activityId: activity.id,
      });
    });
  });
};

const getSignalAvailable = (student) => {
  if (student.id === SENSOR_STUDENT_ID) {
    const latestReading = myData.at(-1);
    return Boolean(
      latestReading &&
      Date.now() - latestReading.timestamp.getTime() <= SIGNAL_TIMEOUT_MS
    );
  }

  return student.hasSignal !== false &&
    Date.now() - student.lastReadingAt.getTime() <= SIGNAL_TIMEOUT_MS;
};

const getPatternSummary = (student, measurements, activeActivity) => {
  const activityReadings = measurements
    .filter((measurement) => measurement.activityId === activeActivity.id)
    .slice(-12);

  if (!activityReadings.length) {
    return `Pulsen följs tillsammans med ${activeActivity.title.toLowerCase()}. Aktivitet och annat sammanhang kan påverka mätvärdena.`;
  }

  const values = activityReadings.map((measurement) => measurement.bpm);
  const range = `${Math.min(...values)}–${Math.max(...values)} BPM`;
  return `Under ${activeActivity.title.toLowerCase()} har mätningarna varierat mellan ${range}. Aktivitet och annat sammanhang kan påverka pulsen.`;
};

const renderStudentOptions = () => {
  studentPicker.innerHTML = students.map((student) => `
    <option value="${student.id}" ${student.id === state.selectedStudentId ? "selected" : ""}>
      ${student.name}
    </option>
  `).join("");
};

const renderDashboard = () => {
  // Diagrammet förstörs innan canvasen byts ut vid omrendering.
  activeChart?.destroy();
  activeChart = null;

  const student = getStudent();
  const activity = getActiveActivity();
  const measurements = getStudentMeasurements(student);
  const liveReading = student.id === SENSOR_STUDENT_ID
    ? myData.at(-1)
    : null;
  const latestBpm = liveReading?.bpm ??
    (student.id === SENSOR_STUDENT_ID ? null : student.history.at(-1) ?? student.baseline);
  const signalAvailable = getSignalAvailable(student);
  const difference = latestBpm === null ? null : latestBpm - student.baseline;
  const latestDifference = difference === null
    ? "Ingen aktuell mätning"
    : `${difference > 0 ? "+" : ""}${difference} BPM`;
  const latestReadingTime = liveReading?.timestamp ?? student.lastReadingAt;

  renderStudentOptions();
  dashboardContent.innerHTML = `
    <section class="sensor-card card" aria-labelledby="sensor-title">
      <div class="sensor-heading">
        <div>
          <p class="section-kicker">1 · Sensor och mätning</p>
          <h2 id="sensor-title">Senaste mätning</h2>
        </div>
        <span class="signal-status ${signalAvailable ? "is-connected" : "is-missing"}">
          <i aria-hidden="true"></i>${signalAvailable ? "Signal aktiv" : "Signal saknas"}
        </span>
      </div>
      <div class="sensor-details">
        <div class="latest-reading">
          <strong>${latestBpm ?? "—"}</strong><span>BPM</span>
          <small>${liveReading || student.id !== SENSOR_STUDENT_ID
            ? `Senast mätt kl. ${formatClockTime(latestReadingTime)}`
            : "Ingen mätning har kommit in ännu"}</small>
        </div>
        <div class="metric">
          <span>Individuell baslinje</span>
          <strong>${student.baseline} BPM</strong>
        </div>
        <div class="metric">
          <span>Skillnad från baslinje</span>
          <strong>${latestDifference}</strong>
        </div>
        <label class="activity-picker">
          <span>Pågående aktivitet</span>
          <select data-action="select-activity" aria-label="Välj aktivitetssammanhang">
            ${activitySchedule.map((item) => `
              <option value="${item.id}" ${item.id === activity.id ? "selected" : ""}>
                ${item.title}
              </option>
            `).join("")}
          </select>
        </label>
      </div>
      ${signalAvailable ? "" : `
        <p class="signal-note">
          ${liveReading
            ? `Signal saknas / Paused. Senaste mätningen kl. ${formatClockTime(latestReadingTime)}; värdet ska inte tolkas som aktuell puls.`
            : "Signal saknas / Paused. Inväntar första giltiga pulsmätningen från sensorn."}
        </p>
      `}
      <p class="mqtt-connection-status" id="mqtt-status" role="status">
        MQTT: ${state.mqttStatus}
      </p>
    </section>

    <section class="chart-card card" aria-labelledby="chart-title">
      <div class="section-heading">
        <div>
          <p class="section-kicker">2 · Information och sammanhang</p>
          <h2 id="chart-title">Puls och dagens aktiviteter</h2>
          <p>${student.id === SENSOR_STUDENT_ID
            ? "Inkomna sensormätningar visas tillsammans med dagens schema."
            : "Simulerade mätvärden visas tillsammans med dagens schema."}</p>
        </div>
        <span class="interval-label">${student.id === SENSOR_STUDENT_ID ? "Sensor · MQTT" : "Simulering"}</span>
      </div>
      <div class="chart-legend" aria-label="Diagramförklaring">
        <span><i class="legend-pulse" aria-hidden="true"></i>Puls</span>
        <span><i class="legend-baseline" aria-hidden="true"></i>Baslinje</span>
        ${activitySchedule.map((item, index) => `
          <span><i class="legend-activity legend-activity-${index}" aria-hidden="true"></i>${item.title}</span>
        `).join("")}
      </div>
      <div class="chart-wrap">
        <canvas id="pulse-chart" role="img" aria-label="Puls och aktivitetskontext över dagen"></canvas>
      </div>
      <p class="chart-note">Aktivitetsstaplarna visar sammanhang, inte en bedömning av pulsen.</p>
    </section>

    <section class="knowledge-card card" aria-labelledby="knowledge-title">
      <div>
        <p class="section-kicker">3 · Kunskap och uppföljning</p>
        <h2 id="knowledge-title">Mönster i sammanhang</h2>
        <p>${getPatternSummary(student, measurements, activity)}</p>
      </div>
      <button
        class="follow-up-button ${state.followedUp.has(student.id) ? "is-marked" : ""}"
        type="button"
        data-action="follow-up"
        aria-pressed="${state.followedUp.has(student.id)}"
      >
        ${state.followedUp.has(student.id) ? "Uppföljning markerad" : "Uppmärksammat – erbjöd paus"}
      </button>
    </section>
  `;

  const canvas = dashboardContent.querySelector("#pulse-chart");
  if (window.Chart) {
    activeChart = createContextChart(
      window.Chart,
      canvas,
      student,
      measurements,
      activitySchedule,
      student.id === SENSOR_STUDENT_ID ? myData : null
    );
  } else {
    canvas.replaceWith(Object.assign(document.createElement("p"), {
      className: "chart-error",
      textContent: "Diagrammet kunde inte laddas. Kontrollera anslutningen och försök igen.",
    }));
  }
};

const handleDashboardChange = (event) => {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) return;

  if (target.dataset.action === "select-student") {
    if (!students.some((student) => student.id === target.value)) return;
    state.selectedStudentId = target.value;
    renderDashboard();
  } else if (target.dataset.action === "select-activity") {
    if (!activitySchedule.some((activity) => activity.id === target.value)) return;
    state.activeActivityId = target.value;
    renderDashboard();
  }
};

const handleDashboardClick = (event) => {
  const target = event.target;
  const button = target instanceof Element ? target.closest('[data-action="follow-up"]') : null;
  if (!button) return;

  if (state.followedUp.has(state.selectedStudentId)) {
    state.followedUp.delete(state.selectedStudentId);
  } else {
    state.followedUp.add(state.selectedStudentId);
  }
  renderDashboard();
};

const recordMeasurement = (student) => {
  if (student.id === SENSOR_STUDENT_ID) return;

  const activity = getActiveActivity();
  const bpm = getNextReading(student, activity);
  const payload = createSensorPayload(student, bpm, activity);
  const timestamp = new Date(payload.timestamp);
  student.lastReadingAt = timestamp;
  state.measurements.push({
    studentId: student.id,
    bpm: payload.heartRate.bpm,
    timestamp,
    activityId: payload.activity.id,
  });
  state.measurements = state.measurements.filter(
    (measurement) => Date.now() - measurement.timestamp.getTime() <= 7 * 24 * 60 * 60 * 1000
  );
};

const setMqttStatus = (status) => {
  state.mqttStatus = status;
  const statusElement = dashboardContent.querySelector("#mqtt-status");
  if (statusElement) statusElement.textContent = `MQTT: ${status}`;
};

const handleMqttMessage = (payload) => {
  let reading;

  try {
    reading = JSON.parse(payload.toString());
  } catch (error) {
    setMqttStatus(`Meddelandet kunde inte läsas: ${error.message}`);
    return;
  }

  if (
    reading?.studentId &&
    reading.studentId !== SENSOR_STUDENT_ID
  ) {
    setMqttStatus("Meddelandet matchar inte den valda sensorprofilen.");
    return;
  }

  const bpm = Number(reading?.heartRate?.bpm ?? reading?.bpm);
  if (!Number.isFinite(bpm) || bpm <= 0) {
    setMqttStatus("Ansluten, men meddelandet saknar ett giltigt BPM-värde.");
    return;
  }

  const payloadTimestamp = new Date(reading.timestamp);
  const timestamp = Number.isNaN(payloadTimestamp.getTime())
    ? new Date()
    : payloadTimestamp;
  const activity = getActiveActivity();
  const student = students.find((item) => item.id === SENSOR_STUDENT_ID);

  myData.push({ bpm, timestamp });
  if (myData.length > MAX_LIVE_READINGS) myData.shift();

  student.lastReadingAt = timestamp;
  student.hasSignal = true;
  state.measurements.push({
    studentId: student.id,
    bpm,
    timestamp,
    activityId: activity.id,
  });
  state.measurements = state.measurements.filter(
    (measurement) => Date.now() - measurement.timestamp.getTime() <= 7 * 24 * 60 * 60 * 1000
  );

  setMqttStatus("Ansluten – pulsvärde mottaget.");
  renderDashboard();
};

const connectMqtt = () => {
  if (!window.mqtt) {
    setMqttStatus("MQTT-biblioteket kunde inte laddas.");
    return;
  }

  const client = window.mqtt.connect(MQTT_URL, {
    clientId: `calmwave-${Math.random().toString(16).slice(2)}`,
    reconnectPeriod: 3000,
  });

  client.on("connect", () => {
    setMqttStatus("Ansluten – prenumererar…");
    client.subscribe(MQTT_TOPIC, (error) => {
      if (error) {
        setMqttStatus(`Prenumerationen misslyckades: ${error.message}`);
        return;
      }
      setMqttStatus(`Ansluten och prenumererar på ${MQTT_TOPIC}`);
    });
  });

  client.on("message", (_topic, payload) => handleMqttMessage(payload));
  client.on("reconnect", () => setMqttStatus("Återansluter…"));
  client.on("error", (error) => setMqttStatus(`Anslutningsfel: ${error.message}`));
  client.on("close", () => setMqttStatus("Anslutningen stängdes."));
};

const initialize = () => {
  dashboardDate.textContent = formatDate(new Date());
  seedMeasurementHistory();
  renderDashboard();

  dashboardRoot.addEventListener("change", handleDashboardChange);
  dashboardRoot.addEventListener("click", handleDashboardClick);
  connectMqtt();

  window.setInterval(() => {
    students.forEach(recordMeasurement);
    renderDashboard();
  }, MEASUREMENT_INTERVAL_MS);

  let signalSnapshot = students.map(getSignalAvailable).join(",");
  window.setInterval(() => {
    const nextSnapshot = students.map(getSignalAvailable).join(",");
    if (nextSnapshot === signalSnapshot) return;
    signalSnapshot = nextSnapshot;
    renderDashboard();
  }, 30_000);
};

initialize();
