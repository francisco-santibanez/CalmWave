import { evaluatePulse } from "./pulseEvaluator.js";
import {
  students,
  activitySchedule,
  getNextReading,
  createSensorPayload,
} from "./pulseSimulator.js";
import {
  createPulseChart,
  createClassPulseChart,
} from "./chartConfig.js";
import { renderKlassOchEleverView } from "./components/KlassOchEleverView.js";
import { renderStatistikView } from "./components/StatistikView.js";
import { renderPulsView } from "./components/PulsView.js";
import { renderNotiserView } from "./components/NotiserView.js";
import { renderMeddelandeView } from "./components/MeddelandeView.js";

const viewRoot = document.querySelector("#view-root");
const teacherNav = document.querySelector(".teacher-nav");
const dashboardDate = document.querySelector("#dashboard-date");
const MEASUREMENT_INTERVAL_MS = 10 * 60 * 1000;
const SIGNAL_TIMEOUT_MS = 15 * 60 * 1000;
const SUPPORT_NOTICE =
  "Förändringar i elevens mätvärden har registrerats. Kontrollera om eleven behöver stöd eller en paus.";

const state = {
  selectedView: "puls",
  selectedStudentId: students[0].id,
  activeActivityId: activitySchedule[0].id,
  students,
  schedule: activitySchedule,
  measurements: [],
  notifications: [],
  messages: [],
  messageTemplates: [
    "Vill du ta en kort paus tillsammans?",
    "Ska vi gå igenom nästa steg i lugn takt?",
    "Vill du prova en lugnare arbetsplats en stund?",
  ],
};

let activeChart = null;

const formatClockTime = (date) =>
  new Intl.DateTimeFormat("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

const formatDate = (date) =>
  new Intl.DateTimeFormat("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);

const getBpm = (student) => student.history.at(-1) ?? student.baseline;

const hasFreshSignal = (student) =>
  student.hasSignal !== false &&
  Date.now() - student.lastReadingAt.getTime() <= SIGNAL_TIMEOUT_MS;

const getActiveActivity = () =>
  activitySchedule.find((activity) => activity.id === state.activeActivityId) ??
  activitySchedule[0];

const getActivityAt = (date) => {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return activitySchedule.find((activity) => {
    const [start, end] = activity.time.split("–");
    const toMinutes = (time) => {
      const [hours, mins] = time.split(":").map(Number);
      return hours * 60 + mins;
    };
    return minutes >= toMinutes(start) && minutes < toMinutes(end);
  });
};

const seedMeasurementHistory = () => {
  students.forEach((student) => {
    const latestTime = student.lastReadingAt.getTime();
    student.history.forEach((bpm, index) => {
      const stepsFromLatest = student.history.length - index - 1;
      const measuredAt = new Date(
        latestTime - stepsFromLatest * MEASUREMENT_INTERVAL_MS
      );
      const activity = getActivityAt(measuredAt);
      if (!activity) return;

      state.measurements.push({
        studentId: student.id,
        bpm,
        timestamp: measuredAt,
        activityId: activity.id,
      });
    });
  });
};

const getPassAverages = (student) =>
  activitySchedule.map((activity) => {
    const readings = state.measurements
      .filter(
        (measurement) =>
          measurement.studentId === student.id &&
          measurement.activityId === activity.id &&
          measurement.timestamp.toDateString() === new Date().toDateString()
      )
      .map((measurement) => measurement.bpm);
    const average = readings.length
      ? Math.round(readings.reduce((sum, bpm) => sum + bpm, 0) / readings.length)
      : null;
    const delta = average === null ? null : average - student.baseline;

    return {
      ...activity,
      average,
      count: readings.length,
      delta,
      deltaClass: delta === null ? "" : delta > 0 ? "above" : "near",
    };
  });

const createViewState = () => {
  const now = new Date();
  const viewStudents = students.map((student) => {
    const bpm = getBpm(student);
    const evaluation = evaluatePulse(
      bpm,
      student.baseline,
      student.lastActivityOffset ?? 0
    );
    return {
      ...student,
      bpm,
      evaluation,
      signalAvailable: hasFreshSignal(student),
      lastMeasurementTime: formatClockTime(student.lastReadingAt),
    };
  });
  const selectedStudent =
    viewStudents.find((student) => student.id === state.selectedStudentId) ??
    viewStudents[0];
  const todayMeasurementCount = state.measurements.filter(
    (measurement) =>
      measurement.studentId === selectedStudent.id &&
      measurement.timestamp.toDateString() === now.toDateString()
  ).length;

  return {
    ...state,
    students: viewStudents,
    selectedStudent,
    activeActivity: getActiveActivity(),
    passAverages: getPassAverages(selectedStudent),
    todayMeasurementCount,
    notifications: [...state.notifications]
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((notice) => ({
        ...notice,
        formattedTime: formatClockTime(notice.timestamp),
      })),
    messages: [...state.messages]
      .sort((a, b) => b.timestamp - a.timestamp)
      .map((message) => ({
        ...message,
        formattedTime: formatClockTime(message.timestamp),
      })),
  };
};

const renderers = {
  klass: renderKlassOchEleverView,
  statistik: renderStatistikView,
  puls: renderPulsView,
  notiser: renderNotiserView,
  meddelande: renderMeddelandeView,
};

const syncNavigation = () => {
  teacherNav.querySelectorAll("[data-view]").forEach((button) => {
    const isActive = button.dataset.view === state.selectedView;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
};

// Diagraminstanser förstörs innan vyns canvas byts ut.
const renderCurrentView = () => {
  if (activeChart) {
    activeChart.destroy();
    activeChart = null;
  }

  const viewState = createViewState();
  const renderView = renderers[state.selectedView] ?? renderPulsView;
  viewRoot.innerHTML = renderView(viewState);
  syncNavigation();

  if (state.selectedView === "puls") {
    activeChart = createPulseChart(
      window.Chart,
      viewRoot.querySelector("#pulse-chart"),
      viewState.selectedStudent.baseline,
      viewState.selectedStudent.history,
      viewState.selectedStudent.lastReadingAt
    );
  } else if (state.selectedView === "klass") {
    activeChart = createClassPulseChart(
      window.Chart,
      viewRoot.querySelector("#class-pulse-chart"),
      students,
      evaluatePulse
    );
  }
};

const selectStudent = (studentId, openPulseView = false) => {
  if (!students.some((student) => student.id === studentId)) return;
  state.selectedStudentId = studentId;
  if (openPulseView) state.selectedView = "puls";
  renderCurrentView();
};

const addMeasurement = (student, bpm, payload) => {
  const timestamp = new Date(payload.timestamp);
  state.measurements.push({
    studentId: student.id,
    bpm,
    timestamp,
    activityId: state.activeActivityId,
  });
  state.measurements = state.measurements.filter(
    (measurement) =>
      Date.now() - measurement.timestamp.getTime() <= 7 * 24 * 60 * 60 * 1000
  );

  const evaluation = evaluatePulse(
    bpm,
    student.baseline,
    student.lastActivityOffset ?? 0
  );
  if (evaluation.supportNeeded) {
    state.notifications.push({
      id: `${student.id}-${timestamp.getTime()}`,
      studentId: student.id,
      studentName: student.name,
      bpm,
      baseline: student.baseline,
      timestamp,
      message: SUPPORT_NOTICE,
      followedUp: false,
    });
  }
};

const handleViewAction = (event) => {
  const target = event.target;
  const actionElement = target instanceof Element
    ? target.closest("[data-action]")
    : null;
  if (!actionElement) return;

  if (actionElement.dataset.action === "select-student") {
    if (
      (actionElement.tagName === "SELECT" && event.type !== "change") ||
      (actionElement.tagName === "BUTTON" && event.type !== "click")
    ) return;
    const studentId = actionElement.dataset.studentId ?? actionElement.value;
    if (studentId) {
      selectStudent(
        studentId,
        actionElement.tagName === "BUTTON"
      );
    }
  } else if (actionElement.dataset.action === "select-activity") {
    if (!activitySchedule.some((item) => item.id === actionElement.dataset.activityId)) return;
    state.activeActivityId = actionElement.dataset.activityId;
    renderCurrentView();
  } else if (actionElement.dataset.action === "follow-up") {
    const notice = state.notifications.find(
      (item) => item.id === actionElement.dataset.noticeId
    );
    if (!notice) return;
    notice.followedUp = true;
    renderCurrentView();
  } else if (actionElement.dataset.action === "log-message") {
    const template = state.messageTemplates[Number(actionElement.dataset.templateIndex)];
    if (!template) return;
    state.messages.push({
      studentId: state.selectedStudentId,
      text: template,
      timestamp: new Date(),
    });
    renderCurrentView();
  }
};

const initialize = () => {
  dashboardDate.textContent = formatDate(new Date());
  seedMeasurementHistory();
  renderCurrentView();

  teacherNav.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button || !renderers[button.dataset.view]) return;
    state.selectedView = button.dataset.view;
    renderCurrentView();
  });

  viewRoot.addEventListener("click", handleViewAction);
  viewRoot.addEventListener("change", handleViewAction);

  window.setInterval(() => {
    students.forEach((student) => {
      const bpm = getNextReading(student, getActiveActivity());
      const payload = createSensorPayload(student, bpm, getActiveActivity());
      addMeasurement(student, bpm, payload);
    });
    renderCurrentView();
  }, MEASUREMENT_INTERVAL_MS);

  let signalSnapshot = students.map(hasFreshSignal).join(",");
  window.setInterval(() => {
    const nextSnapshot = students.map(hasFreshSignal).join(",");
    if (nextSnapshot === signalSnapshot) return;
    signalSnapshot = nextSnapshot;
    renderCurrentView();
  }, 30000);
};

initialize();
