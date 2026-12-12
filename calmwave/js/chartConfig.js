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

const formatClockTime = (date) =>
  new Intl.DateTimeFormat("sv-SE", { hour: "2-digit", minute: "2-digit" }).format(date);

const getTimeline = (student) => student.history.map((bpm, index) => {
  const minutesBack = (student.history.length - index - 1) * 10;
  const timestamp = new Date(student.lastReadingAt.getTime() - minutesBack * 60_000);
  return { bpm, timestamp, label: formatClockTime(timestamp) };
});

export const createContextChart = (Chart, canvas, student, measurements, activities) => {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Diagrammets canvas kunde inte initieras.");

  const colors = getThemeColors();
  const timeline = getTimeline(student);
  const activityColors = [
    withAlpha(colors.softSage, 0.62),
    withAlpha(colors.freshMint, 0.43),
    withAlpha(colors.deepPine, 0.28),
    withAlpha(colors.softSage, 0.88),
    withAlpha(colors.freshMint, 0.72),
    withAlpha(colors.deepPine, 0.18),
  ];
  const measurementByTime = new Map(
    measurements.map((measurement) => [measurement.timestamp.getTime(), measurement])
  );
  // Varje stapel kopplas till samma tidsstämpel som pulsens 10-minuterspunkt.
  const activityIds = timeline.map(({ timestamp }) => {
    const measurement = measurementByTime.get(timestamp.getTime());
    return measurement?.activityId ?? null;
  });

  const datasets = activities.map((activity, index) => ({
    type: "bar",
    label: activity.title,
    data: activityIds.map((activityId) => activityId === activity.id ? 1 : 0),
    yAxisID: "schedule",
    stack: "schedule",
    backgroundColor: activityColors[index % activityColors.length],
    borderWidth: 0,
    barPercentage: 0.82,
    categoryPercentage: 0.9,
    order: 2,
  }));

  datasets.push(
    {
      type: "line",
      label: "Puls",
      data: timeline.map((point) => point.bpm),
      yAxisID: "pulse",
      borderColor: colors.clinicNight,
      backgroundColor: colors.freshMint,
      borderWidth: 2.5,
      pointRadius: timeline.map((_, index) => index === timeline.length - 1 ? 4 : 1.5),
      pointHoverRadius: 5,
      pointBackgroundColor: colors.freshMint,
      pointBorderColor: colors.clinicNight,
      pointBorderWidth: 1,
      tension: 0.32,
      order: 1,
    },
    {
      type: "line",
      label: "Baslinje",
      data: timeline.map(() => student.baseline),
      yAxisID: "pulse",
      borderColor: colors.deepPine,
      borderWidth: 1.5,
      borderDash: [6, 5],
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
      order: 0,
    }
  );

  return new Chart(context, {
    type: "bar",
    data: {
      labels: timeline.map((point) => point.label),
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: "index" },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: colors.clinicNight,
          titleFont: { size: 12, weight: "600" },
          bodyFont: { size: 11 },
          padding: 11,
          callbacks: {
            title: (items) => items[0]?.label ?? "",
            label: (item) => {
              if (item.dataset.type === "bar") {
                return item.raw ? `Aktivitet: ${item.dataset.label}` : null;
              }
              if (item.dataset.label === "Puls") return `Puls: ${item.raw} BPM`;
              return `Baslinje: ${item.raw} BPM`;
            },
          },
        },
      },
      scales: {
        x: {
          stacked: true,
          border: { display: false },
          grid: { display: false },
          ticks: {
            color: colors.deepPine,
            font: { size: 10 },
            maxTicksLimit: 8,
            maxRotation: 0,
          },
        },
        pulse: {
          type: "linear",
          position: "left",
          min: 40,
          suggestedMax: 120,
          border: { display: false },
          grid: { color: withAlpha(colors.softSage, 0.7), drawTicks: false },
          ticks: {
            stepSize: 20,
            padding: 9,
            color: colors.deepPine,
            font: { size: 10 },
            callback: (value) => `${value}`,
          },
          title: {
            display: true,
            text: "Puls · BPM",
            color: colors.deepPine,
            font: { size: 10, weight: "600" },
          },
        },
        schedule: {
          type: "linear",
          position: "right",
          min: 0,
          max: 4,
          stacked: true,
          display: false,
          grid: { drawOnChartArea: false },
        },
      },
    },
  });
};
