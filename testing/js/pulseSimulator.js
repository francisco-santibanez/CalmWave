const createInitialHistory = (baseline, seed) => {
  const history = [];
  let value = baseline;

  for (let i = 29; i >= 0; i -= 1) {
    const variation = Math.sin((30 - i + seed) * 0.55) * 3;
    value = baseline + variation + (Math.sin((30 - i) * 1.7) * 1.2);
    history.push(Math.round(value));
  }

  return history;
};

export const students = [
  { id: "CW-01", name: "Elev #01", initials: "01", age: "12 år", group: "Årskurs 6A", baseline: 75, history: createInitialHistory(75, 1), note: "Fungerar bra i lugna och förutsägbara aktiviteter.", hasSignal: true, lastReadingAt: new Date(), lastActivityOffset: 0 },
  { id: "CW-02", name: "Elev #02", initials: "02", age: "12 år", group: "Årskurs 6A", baseline: 72, history: createInitialHistory(72, 4), note: "Kan behöva en kort återkoppling efter övergångar.", hasSignal: true, lastReadingAt: new Date(), lastActivityOffset: 0 },
  { id: "CW-03", name: "Elev #03", initials: "03", age: "11 år", group: "Årskurs 6A", baseline: 78, history: createInitialHistory(78, 7), note: "Fungerar väl när arbetet delas upp i mindre steg.", hasSignal: true, lastReadingAt: new Date(), lastActivityOffset: 0 },
  { id: "CW-04", name: "Elev #04", initials: "04", age: "12 år", group: "Årskurs 6A", baseline: 73, history: createInitialHistory(73, 10), note: "Tyst arbetsplats kan vara ett bra stöd vid hög stimulans.", hasSignal: true, lastReadingAt: new Date(), lastActivityOffset: 0 },
  { id: "CW-05", name: "Elev #05", initials: "05", age: "11 år", group: "Årskurs 6A", baseline: 76, history: createInitialHistory(76, 13), note: "Korta pauser hjälper vid långa arbetsmoment.", hasSignal: true, lastReadingAt: new Date(), lastActivityOffset: 0 },
];

export const activitySchedule = [
  { id: "planning", time: "08:15–09:00", title: "Individuell planering", type: "Lugn aktivitet", pulseOffset: 0 },
  { id: "math", time: "09:10–10:00", title: "Matematik · eget arbete", type: "Låg aktivitet", pulseOffset: 2 },
  { id: "movement", time: "10:15–11:00", title: "Idrott och rörelse", type: "Rörelse", pulseOffset: 10 },
  { id: "lunch", time: "11:00–11:40", title: "Lunchrast", type: "Rast", pulseOffset: 4 },
  { id: "group", time: "12:00–12:50", title: "Grupparbete", type: "Samarbete", pulseOffset: 5 },
  { id: "reading", time: "13:00–13:45", title: "Läsning och återhämtning", type: "Lugn aktivitet", pulseOffset: -2 },
];

export const getNextReading = (student, activity) => {
  const latest = student.history.at(-1) ?? student.baseline;
  const activityTarget = student.baseline + activity.pulseOffset;
  const drift = (activityTarget - latest) * 0.6;
  const variation = (Math.random() - 0.5) * 4;
  const next = Math.max(48, Math.round(latest + drift + variation));

  student.history.push(next);
  if (student.history.length > 30) {
    student.history.shift();
  }

  student.hasSignal = true;
  student.lastReadingAt = new Date();
  student.lastActivityOffset = activity.pulseOffset;
  student.lastActivityId = activity.id;
  return next;
};

export const createSensorPayload = (student, bpm, activity) => ({
  deviceId: "NodeMCU-CalmWave-01",
  sensor: "MAX30102",
  studentId: student.id,
  timestamp: new Date().toISOString(),
  activity: {
    id: activity.id,
    type: activity.type,
  },
  heartRate: {
    bpm,
  },
});
