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
    ? value.split("").map((channel) => Number.parseInt(channel + channel, 16))
    : [0, 2, 4].map((index) => Number.parseInt(value.slice(index, index + 2), 16));
  return `rgba(${channels.join(", ")}, ${alpha})`;
};

const getPulseColor = (value, reference, colors) => {
  if (value - reference >= reference * 0.12) return colors.deepPine;
  return colors.freshMint;
};

const formatClockTime = (date) =>
  new Intl.DateTimeFormat("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

const getTimeLabels = (history, latestReadingAt) => {
  const latestTime = latestReadingAt.getTime();
  return history.map((_, index) => {
    const minutesBeforeLatest = (history.length - 1 - index) * 10;
    const measuredAt = new Date(latestTime - minutesBeforeLatest * 60 * 1000);
    return formatClockTime(measuredAt);
  });
};

export const createPulseChart = (Chart, canvas, baseline, history, latestReadingAt) => {
  const context = canvas.getContext("2d");
  const colors = getThemeColors();

  const gradient = context.createLinearGradient(0, 0, 0, 260);
  gradient.addColorStop(0, withAlpha(colors.freshMint, 0.28));
  gradient.addColorStop(1, withAlpha(colors.freshMint, 0));

  return new Chart(context, {
    type: "line",
    data: {
      labels: getTimeLabels(history, latestReadingAt),
      datasets: [
        {
          label: "Puls",
          data: history,
          borderColor: colors.deepPine,
          backgroundColor: gradient,
          borderWidth: 2,
          pointRadius: history.map((_, index) => index === history.length - 1 ? 5 : 0),
          pointHoverRadius: 5,
          pointBackgroundColor: history.map((value) => getPulseColor(value, baseline, colors)),
          pointBorderColor: colors.paper,
          pointBorderWidth: 2,
          fill: true,
          tension: 0.38,
        },
        {
          label: "Baslinje",
          data: history.map(() => baseline),
          borderColor: colors.softSage,
          borderWidth: 1.5,
          borderDash: [6, 6],
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        intersect: false,
        mode: "index",
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.clinicNight,
          titleFont: { size: 11 },
          bodyFont: { size: 11 },
          padding: 10,
          displayColors: false,
          callbacks: {
            label: (item) => `${item.raw} BPM`,
          },
        },
      },
      scales: {
        x: {
          border: { display: false },
          grid: { display: false },
          ticks: {
            color: colors.deepPine,
            font: { size: 9 },
            maxTicksLimit: 6,
          },
        },
        y: {
          min: 40,
          suggestedMax: 120,
          border: { display: false },
          grid: {
            color: withAlpha(colors.softSage, 0.65),
            drawTicks: false,
          },
          ticks: {
            stepSize: 20,
            padding: 8,
            color: colors.deepPine,
            font: { size: 9 },
          },
        },
      },
    },
  });
};

export const updatePulseChart = (chart, student) => {
  const colors = getThemeColors();
  const values = student.history;
  const contextualBaseline =
    student.baseline + (student.lastActivityOffset ?? 0);
  chart.data.labels = getTimeLabels(values, student.lastReadingAt);
  chart.data.datasets[0].data = values;
  chart.data.datasets[0].pointRadius = values.map((_, index) =>
    index === values.length - 1 ? 5 : 0
  );
  chart.data.datasets[0].pointBackgroundColor = values.map((value, index) =>
    getPulseColor(
      value,
      index === values.length - 1 ? contextualBaseline : student.baseline,
      colors
    )
  );
  chart.data.datasets[1].data = values.map(() => student.baseline);
  chart.update("none");
};

export const createClassPulseChart = (Chart, canvas, students, evaluatePulse) => {
  const context = canvas.getContext("2d");
  const colors = getThemeColors();
  const hasFreshSignal = (student) =>
    student.hasSignal !== false &&
    Date.now() - student.lastReadingAt.getTime() <= 15 * 60 * 1000;

  const getBarColor = (student) => {
    if (!hasFreshSignal(student)) return colors.softSage;
    const evaluation = evaluatePulse(
      student.history.at(-1) ?? student.baseline,
      student.baseline,
      student.lastActivityOffset ?? 0
    );
    if (evaluation.level === "high") return colors.deepPine;
    if (evaluation.level === "elevated") return colors.softSage;
    return colors.freshMint;
  };

  return new Chart(context, {
    type: "bar",
    data: {
      labels: students.map((student) => student.name),
      datasets: [{
        label: "Nuvarande puls",
        data: students.map((student) => student.history.at(-1) ?? student.baseline),
        backgroundColor: students.map(getBarColor),
        borderRadius: 7,
        borderSkipped: false,
        maxBarThickness: 52,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.clinicNight,
          padding: 10,
          displayColors: false,
          callbacks: {
            label: (item) => `${item.raw} BPM`,
          },
        },
      },
      scales: {
        x: {
          border: { display: false },
          grid: { display: false },
          ticks: { color: colors.deepPine, font: { size: 10, weight: "700" } },
        },
        y: {
          min: 40,
          suggestedMax: 120,
          border: { display: false },
          grid: { color: withAlpha(colors.softSage, 0.65), drawTicks: false },
          ticks: {
            stepSize: 20,
            padding: 8,
            color: colors.deepPine,
            font: { size: 9 },
          },
        },
      },
    },
  });
};

export const updateClassPulseChart = (chart, students, evaluatePulse) => {
  const colors = getThemeColors();
  chart.data.datasets[0].data = students.map((student) => {
    const fresh =
      student.hasSignal !== false &&
      Date.now() - student.lastReadingAt.getTime() <= 15 * 60 * 1000;
    return fresh ? (student.history.at(-1) ?? student.baseline) : null;
  });
  chart.data.datasets[0].backgroundColor = students.map((student) => {
    const fresh =
      student.hasSignal !== false &&
      Date.now() - student.lastReadingAt.getTime() <= 15 * 60 * 1000;
    if (!fresh) return colors.softSage;
    const evaluation = evaluatePulse(
      student.history.at(-1) ?? student.baseline,
      student.baseline,
      student.lastActivityOffset ?? 0
    );
    if (evaluation.level === "high") return colors.deepPine;
    if (evaluation.level === "elevated") return colors.softSage;
    return colors.freshMint;
  });
  chart.update("none");
};
