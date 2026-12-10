# Chart.js – snabbguide

För nya studenter på samma nivå. Minimal text, fungerande exempel med flera kurvor.

## Förutsättningar

1. **HTML `<canvas>`** – ritytan där diagrammet målas.
2. **Chart.js (CDN)** – laddar biblioteket i webbläsaren.
3. **JavaScript** – skapar `new Chart(ctx, config)` med `datasets` för flera kurvor.

## HTML

```html
<!DOCTYPE html>
<html lang="sv">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CalmWave – Diagram</title>
  <link rel="stylesheet" href="chart.css" />
  <script src="[https://cdn.jsdelivr.net/npm/chart.js](https://cdn.jsdelivr.net/npm/chart.js)"></script>
</head>
<body>
  <main class="chart-card">
    <canvas id="calmwaveChart"></canvas>
  </main>
  <script src="chart.js" defer></script>
</body>
</html>
```

## CSS

```CSS
.chart-card {
  max-width: 720px;
  margin: 2rem auto;
  padding: 1rem;
}

canvas {
  width: 100%;
  height: auto;
}
```
## JavaScript (flera kurvor)  

- JavaScript är ett programmeringsspråk som används för att skapa dynamiska och interaktiva webbsidor.
- I CalmWave använder vi JavaScript tillsammans med biblioteket Chart.js för att visualisera mätvärden över tid.
- Med `labels` anger vi tidpunkter och med `datasets` bestämmer vi vilka värden och kurvor som visas.
- Diagrammet gör det lättare att upptäcka förändringar och återkommande mönster.

  
Varje objekt i `datasets` ritar en egen kurva i samma `<canvas>`.

```JavaScript
const ctx = document.getElementById("calmwaveChart");

const calmwaveChart = new Chart(ctx, {
  type: "line",
  data: {
    labels: ["08:00", "09:00", "10:00", "11:00", "12:00"],
    datasets: [
      {
        label: "Puls (bpm)",
        data: [68, 74, 88, 79, 71],
        borderColor: "#1d4ed8",
        backgroundColor: "rgba(29, 78, 216, 0.15)",
        tension: 0.3
      },
      {
        label: "Stressnivå (%)",
        data: [25, 40, 72, 48, 30],
        borderColor: "#dc2626",
        backgroundColor: "rgba(220, 38, 38, 0.15)",
        tension: 0.3
      }
    ]
  },
  options: {
    responsive: true,
    interaction: {
      mode: "index",
      intersect: false
    },
    scales: {
      y: {
        beginAtZero: true
      }
    }
  }
});
```

## Viktiga lärdomar
* `getContext` / element: Skicka `<canvas>`-elementet till `new Chart(...)`.

* Flera kurvor: Lägg till fler objekt i `datasets` arrayen.

* `interaction.mode: "index"`: Visar värden för alla kurvor vid samma tidpunkt vid hover.
