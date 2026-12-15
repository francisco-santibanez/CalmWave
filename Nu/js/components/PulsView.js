export const renderPulsView = (state) => {
  const student = state.selectedStudent;
  const difference = student.bpm - student.baseline;
  const differenceLabel = `${difference > 0 ? "+" : ""}${difference} BPM`;

  return `
    <section class="view-page" aria-labelledby="view-title">
      <div class="view-heading">
        <div>
          <p class="section-kicker">Puls · ${student.id}</p>
          <h2 id="view-title">${student.name}</h2>
          <p class="view-description">Mätningar under dagen · klockslag visas lokalt · var 10:e minut.</p>
        </div>
        <label class="student-picker">
          <span>Vald elev</span>
          <select data-action="select-student">
            ${state.students.map((item) => `
              <option value="${item.id}" ${item.id === student.id ? "selected" : ""}>
                ${item.name} · ${item.id}
              </option>
            `).join("")}
          </select>
        </label>
      </div>

      <div class="pulse-view-grid">
        <article class="card pulse-view-card">
          <div class="pulse-view-summary">
            <div>
              <p class="section-kicker">Senaste mätning · ${student.lastMeasurementTime}</p>
              <div class="pulse-view-reading">
                <strong>${student.signalAvailable ? student.bpm : "—"}</strong>
                <span>BPM</span>
              </div>
            </div>
            <span class="signal-pill ${student.signalAvailable ? "signal-active" : "signal-missing"}">
              <i aria-hidden="true"></i>${student.signalAvailable ? "Aktiv" : "Signal saknas / Paused"}
            </span>
          </div>

          ${student.signalAvailable ? "" : `
            <p class="signal-message">
              Ingen ny signal. Senaste mätningen kl. ${student.lastMeasurementTime}; kontrollera sensorn innan värdet tolkas.
            </p>
          `}

          <div class="pulse-metric-row">
            <div><span>Individuell baslinje</span><strong>${student.baseline} BPM</strong></div>
            <div><span>Skillnad från baslinje</span><strong>${student.signalAvailable ? differenceLabel : "Ingen aktuell mätning"}</strong></div>
            <div><span>Aktivitetssammanhang</span><strong>${state.activeActivity.title}</strong></div>
          </div>

          <div class="chart-heading">
            <div>
              <h3>Puls under dagen</h3>
              <p>Den streckade linjen visar individuell baslinje.</p>
            </div>
            <span class="baseline-key"><i aria-hidden="true"></i>${student.baseline} BPM</span>
          </div>
          <div class="chart-wrap">
            <canvas id="pulse-chart" aria-label="Linje diagram med puls och mättider under dagen" role="img"></canvas>
          </div>
        </article>

        <aside class="card support-panel">
          <p class="section-kicker">Pedagogiskt stöd</p>
          <h3>${student.signalAvailable ? student.evaluation.title : "Kontrollera signalen"}</h3>
          <p>${student.signalAvailable
            ? student.evaluation.guidance
            : "Utebliven data ska inte tolkas som en oförändrad eller normal mätning."}</p>
          <p class="support-context">
            Puls kan variera med aktivitet och annat sammanhang. Använd informationen som underlag för omtanke och samtal, inte som diagnos.
          </p>
        </aside>
      </div>
    </section>
  `;
};
