
const getThemeColors = () => {
  const styles = getComputedStyle(document.documentElement);

  return {
    clinicNight: styles.getPropertyValue("--cw-clinic-night").trim(),
    deepPine: styles.getPropertyValue("--cw-deep-pine").trim(),
    freshMint: styles.getPropertyValue("--cw-fresh-mint").trim(),
    softSage: styles.getPropertyValue("--cw-soft-sage").trim(),
    paper: styles.getPropertyValue("--cw-paper").trim(),
  };
};

const withAlpha = (hex, alpha) => {
  const value = hex.replace("#", "");

  const channels = value.length === 3
    ? value.split("").map((channel) =>
        Number.parseInt(channel + channel, 16)
      )
    : [0, 2, 4].map((index) =>
        Number.parseInt(value.slice(index, index + 2), 16)
      );

  return `rgba(${channels.join(", ")}, ${alpha})`;
};

const formatClockTime = (date) =>
  new Intl.DateTimeFormat("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

const getTimeline = (student) =>
  student.history.map((bpm, index) => {
    const minutesBack =
      (student.history.length - index - 1) * 10;

    const timestamp = new Date(
      student.lastReadingAt.getTime() - minutesBack * 60_000
    );

    return {
      bpm,
      timestamp,
      label: formatClockTime(timestamp),
    };
  });

export const createContextChart = (
  Chart,
  canvas,
  student,
  measurements,
  activities,
  myData = null
) => {
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Diagrammets canvas kunde inte initieras.");
  }

  const colors = getThemeColors();
  const timeline = myData === null ? getTimeline(student) : [];

  const toMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  const formatMinutes = (value) => {
    const hours = Math.floor(value / 60);
    const minutes = value % 60;

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  };

  // En dags schema
  const schoolSchedule = [
    { title: "Matematik", start: "08:15", end: "09:05" },
    { title: "Rast", start: "09:05", end: "09:15" },
    { title: "NO", start: "09:15", end: "10:15" },
    { title: "Rast", start: "10:15", end: "10:30" },
    { title: "Svenska", start: "10:30", end: "11:20" },
    { title: "Lunch och rast", start: "11:20", end: "12:10" },
    { title: "SO", start: "12:10", end: "13:00" },
    { title: "Kort rast", start: "13:10", end: "13:20" },
    { title: "Bild", start: "13:20", end: "14:00" },
  ];

  const activityColors = [
    colors.softSage,
    colors.freshMint,
    colors.deepPine,
    colors.softSage,
    colors.freshMint,
    colors.deepPine,
  ];

  // Stående staplar: varje stapel placeras vid lektionens tid.
 const scheduleData = schoolSchedule.map((activity, index) => {
  const start = toMinutes(activity.start);
  const end = toMinutes(activity.end);

  return {
    x: start,
    x2: end,
    y: 29,
    title: activity.title,
    start,
    end,
    backgroundColor: activityColors[index % activityColors.length],
  };
});

  // Pulsens mätpunkter placeras vid sina verkliga klockslag.
  const pulseData = myData !== null
    ? myData.map((point) => ({
        x: point.timestamp.getHours() * 60 + point.timestamp.getMinutes(),
        y: point.bpm,
      }))
    : timeline.map((point, index) => ({
        x: index === 0
          ? toMinutes("00:00")
          : toMinutes(point.label),
        y: point.bpm,
      }));

  const liveTimes = (myData ?? []).map(
    ({ timestamp }) => timestamp.getHours() * 60 + timestamp.getMinutes()
  );
  const timeMin = Math.min(toMinutes("08:15"), ...liveTimes);
  const timeMax = Math.max(toMinutes("14:00"), ...liveTimes);

const baselineData = [
  {
    x: timeMin,
    y: student.baseline,
  },
  {
    x: timeMax,
    y: student.baseline,
  },
];
  
console.log("Timeline:", timeline);
console.log("Pulsdata:", pulseData);
console.log("Baslinjedata:", student.baseline);

const datasets = [
  {
    type: "bar",
    label: "Skolschema",
    data: scheduleData,
    xAxisID: "time",
    yAxisID: "scheduleDuration",
    parsing: false,
    backgroundColor: (ctx) =>
      ctx.raw?.backgroundColor ?? colors.freshMint,
    borderRadius: 4,
    borderSkipped: false,
    barThickness: 18,
    order: 2,
  },
  {
    type: "line",
    label: "Puls",
    data: pulseData,
    xAxisID: "time",
    yAxisID: "pulse",
    parsing: false,
    spanGaps: true,
    borderColor: colors.clinicNight,
    backgroundColor: colors.freshMint,
    borderWidth: 3,
    pointRadius: 4,
    pointHoverRadius: 7,
    pointBackgroundColor: colors.freshMint,
    pointBorderColor: colors.clinicNight,
    tension: 0.32,
    fill: false,
    order: 0,
  },
  {
    type: "line",
    label: "Baslinje",
    data: baselineData,
    xAxisID: "time",
    yAxisID: "pulse",
    parsing: false,
    spanGaps: true,
    borderColor: colors.deepPine,
    borderWidth: 2,
    borderDash: [6, 5],
    pointRadius: 0,
    pointHoverRadius: 0,
    fill: false,
    order: 1,
  },
];
const subjectLabelsPlugin = {
  id: "subjectLabels",

afterDraw(chart) {
  const { ctx, chartArea, scales } = chart;
  const timeScale = scales.time;

  if (!timeScale) return;

  ctx.save();
  ctx.font = "11px Arial";
  ctx.fillStyle = colors.deepPine;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";

  schoolSchedule.forEach((activity) => {
    if (["Rast", "Lunch och rast", "Kort rast"].includes(activity.title)) {
      return;
    }

    const start = toMinutes(activity.start);
    const end = toMinutes(activity.end);
    const middle = (start + end) / 2;

    const x = timeScale.getPixelForValue(middle);

    // Placera ämnesnamnen i en egen rad ovanför tidsaxeln.
    const y = chartArea.bottom + 8;

    ctx.fillText(activity.title, x, y);
  });

  ctx.restore();
}

};
  return new Chart(context, {
    type: "bar",

    data: {
      datasets,
    },

    plugins: [subjectLabelsPlugin],

    options: {
      responsive: true,
      maintainAspectRatio: false,

      interaction: {
        intersect: false,
        mode: "nearest",
      },

      plugins: {
        legend: {
          display: false,
        },

        tooltip: {
          callbacks: {
            title: (items) => {
              const item = items[0];

              if (item.dataset.label === "Skolschema") {
                return item.raw.title;
              }

              return formatMinutes(item.parsed.x);
            },

            label: (item) => {
              if (item.dataset.label === "Skolschema") {
                return `Tid: ${formatMinutes(item.raw.start)}–${formatMinutes(item.raw.end)}`;
              }

              if (item.dataset.label === "Puls") {
                return `Puls: ${item.raw.y} BPM`;
              }

              return `Baslinje: ${item.raw.y} BPM`;
            },
          },
        },
      },

      scales: {
        time: {
          type: "linear",
          position: "bottom",
          min: timeMin,
          max: timeMax,

          border: {
            display: false,
          },

          grid: {
            color: withAlpha(colors.softSage, 0.5),
          },

          ticks: {
            stepSize: 60,
            color: colors.deepPine,
            callback: (value) => formatMinutes(value),
          },

          title: {
            display: true,
            text: "Tid",
            color: colors.deepPine,
          },
        },

        scheduleDuration: {
          type: "linear",
          position: "left",
          min: 0,
          max: 65,
          display: false,
          grid: {
            drawOnChartArea: false,
          },
        },

        pulse: {
          type: "linear",
          position: "left",
          min: 0,
          max: 180,
          display: true,
          beginAtZero: false,

          grid: {
            drawOnChartArea: true,
          },

          title: {
            display: true,
            text: "Puls (BPM)",
            color: colors.deepPine,
          },

          ticks: {
            color: colors.deepPine,
            stepSize: 10,
          },

          grid: {
            color: withAlpha(colors.softSage, 0.5),
          },
        },
      },
    },
  });
};
