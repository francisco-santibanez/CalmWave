export const renderKlassOchEleverView = (state) => `
  <section class="view-page" aria-labelledby="view-title">
    <div class="view-heading">
      <div>
        <p class="section-kicker">Klassöversikt</p>
        <h2 id="view-title">Klass och elever</h2>
        <p class="view-description">Pseudonymiserad översikt med aktuell signal och individuell baslinje.</p>
      </div>
      <span class="view-context">Mätning var 10:e minut</span>
    </div>

    <div class="student-cards">
      ${state.students.map((student) => `
        <article class="card student-card ${student.id === state.selectedStudentId ? "selected" : ""}">
          <div class="student-card-heading">
            <div>
              <p class="section-kicker">${student.id}</p>
              <h3>${student.name}</h3>
            </div>
            <span class="signal-pill ${student.signalAvailable ? "signal-active" : "signal-missing"}">
              <i aria-hidden="true"></i>${student.signalAvailable ? "Aktiv" : "Signal saknas"}
            </span>
          </div>
          <div class="student-card-metrics">
            <div><span>Aktuell puls</span><strong>${student.signalAvailable ? `${student.bpm} BPM` : "—"}</strong></div>
            <div><span>Individuell baslinje</span><strong>${student.baseline} BPM</strong></div>
            <div><span>Senaste mätning</span><strong>${student.lastMeasurementTime}</strong></div>
          </div>
          <button class="view-button" type="button" data-action="select-student"
            data-student-id="${student.id}" aria-label="Visa puls för ${student.name}">
            Visa elevens puls
          </button>
        </article>
      `).join("")}
    </div>

    <section class="card chart-panel" aria-labelledby="class-chart-title">
      <div class="view-heading compact">
        <div>
          <p class="section-kicker">Jämförelse i klassen</p>
          <h3 id="class-chart-title">Senaste tillgängliga pulsmätning</h3>
        </div>
        <span class="view-context">BPM jämfört med elevens egen baslinje</span>
      </div>
      <div class="bar-chart-wrap">
        <canvas id="class-pulse-chart" aria-label="Stapeldiagram över klassens aktuella pulsmätningar" role="img"></canvas>
      </div>
    </section>
  </section>
`;
