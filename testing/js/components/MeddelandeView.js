export const renderMeddelandeView = (state) => `
  <section class="view-page" aria-labelledby="view-title">
    <div class="view-heading">
      <div>
        <p class="section-kicker">Kommunikation och stöd</p>
        <h2 id="view-title">Meddelande</h2>
        <p class="view-description">Logga ett kort, fördefinierat stödmeddelande för vald elev.</p>
      </div>
      <span class="view-context">Vald elev: ${state.selectedStudent.id}</span>
    </div>

    <section class="card message-compose" aria-labelledby="message-options-title">
      <h3 id="message-options-title">Välj ett stödmeddelande</h3>
      <p>Meddelandet loggas lokalt i denna demo. Ingen extern leverans sker.</p>
      <div class="message-options">
        ${state.messageTemplates.map((message, index) => `
          <button class="message-option" type="button" data-action="log-message"
            data-template-index="${index}">
            <span>${message}</span>
            <strong>Logga meddelande</strong>
          </button>
        `).join("")}
      </div>
      <p class="privacy-reminder">
        Skriv inte in personuppgifter, känslig information eller medicinska diagnoser.
        Använd endast pseudonymiserat elev-ID.
      </p>
    </section>

    <section class="card message-history" aria-labelledby="message-history-title">
      <div class="view-heading compact">
        <div>
          <p class="section-kicker">Lokal demo-logg</p>
          <h3 id="message-history-title">Loggade stödmeddelanden</h3>
        </div>
      </div>
      ${state.messages.length ? `
        <div class="message-list">
          ${state.messages.map((item) => `
            <article class="message-entry">
              <div>
                <strong>${item.studentId}</strong>
                <time datetime="${item.timestamp.toISOString()}">${item.formattedTime}</time>
              </div>
              <p>${item.text}</p>
            </article>
          `).join("")}
        </div>
      ` : '<p class="empty-copy">Inga stödmeddelanden har loggats.</p>'}
    </section>
  </section>
`;
