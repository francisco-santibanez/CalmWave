export const renderNotiserView = (state) => `
  <section class="view-page" aria-labelledby="view-title">
    <div class="view-heading">
      <div>
        <p class="section-kicker">Uppföljning</p>
        <h2 id="view-title">Notiser</h2>
        <p class="view-description">Neutrala notiser skapas när en ny mätpunkt avviker från individuell baslinje.</p>
      </div>
      <span class="view-context">${state.notifications.length} notiser</span>
    </div>

    ${state.notifications.length ? `
      <div class="notification-list">
        ${state.notifications.map((notice) => `
          <article class="card notification-card ${notice.followedUp ? "followed-up" : ""}">
            <div class="notification-heading">
              <div>
                <p class="section-kicker">${notice.studentId} · ${notice.studentName}</p>
                <h3>${notice.message}</h3>
              </div>
              <time datetime="${notice.timestamp.toISOString()}">${notice.formattedTime}</time>
            </div>
            <p class="notification-reading">
              Mätpunkt ${notice.bpm} BPM · individuell baslinje ${notice.baseline} BPM
            </p>
            ${notice.followedUp
              ? '<span class="follow-up-status">Uppföljning markerad</span>'
              : `<button class="view-button" type="button" data-action="follow-up"
                  data-notice-id="${notice.id}">Uppmärksammat – erbjöd paus</button>`}
          </article>
        `).join("")}
      </div>
    ` : `
      <div class="card empty-state">
        <h3>Inga notiser ännu</h3>
        <p>Nya notiser visas här om en mätpunkt avviker från elevens baslinje.</p>
      </div>
    `}
  </section>
`;
