import { students, activitySchedule, getNextReading, createSensorPayload } from "./pulseSimulator.js";
import { createContextChart } from "./chartConfig.js";

const dashboardRoot = document.querySelector("#dashboard-root");
const dashboardContent = document.querySelector("#dashboard-content");
const studentPicker = document.querySelector("#student-picker");
const dashboardDate = document.querySelector("#dashboard-date");
const MEASUREMENT_INTERVAL_MS = 10 * 60 * 1000;
const SIGNAL_TIMEOUT_MS = 15 * 60 * 1000;

const state = {
  selectedStudentId: "CW-03",
  activeActivityId: activitySchedule[0].id,
  measurements: [],
  followedUp: new Set(),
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

const getSignalAvailable = (student) =>
  student.hasSignal !== false &&
  Date.now() - student.lastReadingAt.getTime() <= SIGNAL_TIMEOUT_MS;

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
  const latestBpm = student.history.at(-1) ?? student.baseline;
  const signalAvailable = getSignalAvailable(student);
  const difference = latestBpm - student.baseline;
  const latestDifference = `${difference > 0 ? "+" : ""}${difference} BPM`;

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
          <strong>${latestBpm}</strong><span>BPM</span>
          <small>Senast mätt kl. ${formatClockTime(student.lastReadingAt)}</small>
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
          Ingen ny signal har kommit in. Visat värde är den senaste mätningen kl.
          ${formatClockTime(student.lastReadingAt)} och ska inte tolkas som aktuell puls.
        </p>
      `}
    </section>

    <section class="chart-card card" aria-labelledby="chart-title">
      <div class="section-heading">
        <div>
          <p class="section-kicker">2 · Information och sammanhang</p>
          <h2 id="chart-title">Puls och dagens aktiviteter</h2>
          <p>En punkt och en aktivitetsstapel per 10-minutersintervall.</p>
        </div>
        <span class="interval-label">Intervall · 10 min</span>
      </div>
      <div class="chart-legend" aria-label="Diagramförklaring">
        <span><i class="legend-pulse" aria-hidden="true"></i>Puls</span>
        <span><i class="legend-baseline" aria-hidden="true"></i>Baslinje</span>
        ${activitySchedule.map((item, index) => `
          <span><i class="legend-activity legend-activity-${index}" aria-hidden="true"></i>${item.title}</span>
        `).join("")}
      </div>
      <div class="chart-wrap">
        <canvas id="pulse-chart" role="img" aria-label="Puls och aktivitetskontext över 10-minutersintervall"></canvas>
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
      activitySchedule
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

const initialize = () => {
  dashboardDate.textContent = formatDate(new Date());
  seedMeasurementHistory();
  renderDashboard();

  dashboardRoot.addEventListener("change", handleDashboardChange);
  dashboardRoot.addEventListener("click", handleDashboardClick);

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
