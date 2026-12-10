export const renderStatistikView = (state) => `
  <section class="view-page" aria-labelledby="view-title">
    <div class="view-heading">
      <div>
        <p class="section-kicker">Dagsöversikt · ${state.selectedStudent.id}</p>
        <h2 id="view-title">Statistik och aktivitet</h2>
        <p class="view-description">Sammanställning av mätpunkter med tio minuters mellanrum.</p>
      </div>
      <div class="summary-metric">
        <strong>${state.todayMeasurementCount}</strong>
        <span>mätpunkter idag</span>
      </div>
    </div>

    <section class="card schedule-view" aria-labelledby="schedule-view-title">
      <div class="view-heading compact">
        <div>
          <p class="section-kicker">Fiktiv skoldag</p>
          <h3 id="schedule-view-title">Lektions- och aktivitetsschema</h3>
        </div>
        <span class="view-context">Aktivitet ger sammanhang, inte en förklaring i sig</span>
      </div>
      <div class="schedule-list">
        ${state.schedule.map((activity) => `
          <button class="schedule-row ${activity.id === state.activeActivityId ? "active" : ""}"
            type="button" data-action="select-activity" data-activity-id="${activity.id}"
            aria-pressed="${activity.id === state.activeActivityId}">
            <span class="schedule-time">${activity.time}</span>
            <span class="schedule-name">${activity.title}</span>
            <span class="schedule-type">${activity.type}</span>
            <span class="schedule-offset">Simulator ${activity.pulseOffset > 0 ? "+" : ""}${activity.pulseOffset} BPM</span>
          </button>
        `).join("")}
      </div>
      <p class="schedule-footnote">
        Vald aktivitet: <strong>${state.activeActivity.title}</strong>. Påverkan visas endast som en förenklad PoC-simulering.
      </p>
    </section>

    <section class="card stats-table-panel" aria-labelledby="pass-average-title">
      <div class="view-heading compact">
        <div>
          <p class="section-kicker">Elev ${state.selectedStudent.id}</p>
          <h3 id="pass-average-title">Genomsnitt per pass jämfört med baslinje</h3>
        </div>
        <span class="baseline-note">Baslinje ${state.selectedStudent.baseline} BPM</span>
      </div>
      <div class="pass-average-list">
        ${state.passAverages.map((pass) => `
          <div class="pass-average-row">
            <span class="pass-name">${pass.title}</span>
            <span class="pass-time">${pass.time}</span>
            <span class="pass-average">${pass.average === null ? "Väntar på mätning" : `${pass.average} BPM`}</span>
            <span class="pass-delta ${pass.deltaClass}">
              ${pass.delta === null ? "—" : `${pass.delta > 0 ? "+" : ""}${pass.delta} mot baslinje`}
            </span>
          </div>
        `).join("")}
      </div>
      <p class="schedule-footnote">Jämförelser beskriver uppmätta värden och är inte en bedömning av elevens mående.</p>
    </section>
  </section>
`;
