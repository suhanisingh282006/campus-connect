// ==========================================================
// public/js/events.js — Events Hub, Event Detail Countdown,
// QR Registration & "My Registrations" Tickets Page
// ==========================================================

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('events-grid')) {
    initEventsHub();
  }
  if (document.getElementById('event-detail-root')) {
    initEventDetailPage();
  }
  if (document.getElementById('registrations-list')) {
    initRegistrationsPage();
  }
});

// ==================== 1. EVENTS HUB (events.html) ====================
async function initEventsHub() {
  const grid = document.getElementById('events-grid');
  const countEl = document.getElementById('events-count');
  const searchInput = document.getElementById('event-search');
  const categorySelect = document.getElementById('event-category');
  const clubSelect = document.getElementById('event-club');
  const statusTabs = document.querySelectorAll('#event-status-tabs .tab-btn');

  let activeStatus = 'upcoming';
  let searchTimer = null;

  // Populate club filter dropdown
  try {
    const clubData = await apiFetch('/api/clubs');
    if (clubSelect && clubData.clubs) {
      clubSelect.innerHTML =
        '<option value="">All Clubs</option>' +
        clubData.clubs
          .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
          .join('');
    }
  } catch (err) {
    console.warn('Could not load clubs dropdown:', err.message);
  }

  async function loadEvents() {
    grid.innerHTML = '<div class="skeleton-text" style="grid-column:1/-1;">Loading events...</div>';
    try {
      const qs = new URLSearchParams();
      qs.set('status', activeStatus);
      if (categorySelect && categorySelect.value && categorySelect.value !== 'All') {
        qs.set('category', categorySelect.value);
      }
      if (clubSelect && clubSelect.value) {
        qs.set('club_id', clubSelect.value);
      }
      if (searchInput && searchInput.value.trim()) {
        qs.set('search', searchInput.value.trim());
      }

      const data = await apiFetch(`/api/events?${qs.toString()}`);
      const events = data.events || [];

      if (countEl) {
        countEl.textContent = `Showing ${events.length} ${activeStatus} ${events.length === 1 ? 'event' : 'events'}`;
      }

      if (events.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column:1/-1;">
            <h3>No ${escapeHtml(activeStatus)} events found</h3>
            <p>Try clearing your search or switching category/club filters.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = events
        .map(
          (ev) => `
          <article class="card card-interactive">
            <div class="card-top">
              <span class="badge ${getCategoryBadgeClass(ev.category)}">${escapeHtml(ev.category)}</span>
              <span class="badge ${ev.status === 'upcoming' ? 'badge-upcoming' : 'badge-previous'}">
                ${ev.status === 'upcoming' ? 'Upcoming' : 'Previous'}
              </span>
            </div>
            <h3 class="card-title">${escapeHtml(ev.title)}</h3>
            <p class="card-desc">${escapeHtml(ev.description.slice(0, 120))}${ev.description.length > 120 ? '...' : ''}</p>
            <div class="card-meta">
              <span>🏛️ <strong>${escapeHtml(ev.club_name)}</strong></span>
              <span>📅 ${escapeHtml(formatDate(ev.event_date, ev.status === 'upcoming'))}</span>
              <span>📍 ${escapeHtml(ev.venue || 'ABESEC Campus')}</span>
              ${ev.prize_pool ? `<span>🏆 Prize Pool: <strong>${escapeHtml(ev.prize_pool)}</strong></span>` : ''}
            </div>
            <div class="card-footer">
              ${
                ev.is_registered
                  ? '<span class="badge badge-upcoming">Registered ✓</span>'
                  : `<span class="tag-chip">${ev.registration_count} registered</span>`
              }
              <a href="event-detail.html?id=${ev.id}" class="btn ${ev.status === 'upcoming' ? 'btn-primary' : 'btn-secondary'} btn-sm">
                ${ev.status === 'upcoming' ? 'Details & Register →' : 'Winners & Highlights'}
              </a>
            </div>
          </article>
        `
        )
        .join('');
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error" style="grid-column:1/-1;">${escapeHtml(err.message)}</div>`;
    }
  }

  statusTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      statusTabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeStatus = btn.dataset.status;
      loadEvents();
    });
  });

  if (categorySelect) categorySelect.addEventListener('change', loadEvents);
  if (clubSelect) clubSelect.addEventListener('change', loadEvents);
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadEvents, 220);
    });
  }

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('status') === 'previous') {
    activeStatus = 'previous';
    statusTabs.forEach((b) => b.classList.toggle('active', b.dataset.status === 'previous'));
  }

  loadEvents();
}

// ==================== 2. EVENT DETAIL + COUNTDOWN + QR (event-detail.html) ====================
async function initEventDetailPage() {
  const root = document.getElementById('event-detail-root');
  const params = new URLSearchParams(window.location.search);
  const eventId = params.get('id');

  if (!eventId) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Event not specified</h3>
        <a href="events.html" class="btn btn-primary" style="margin-top:12px;">Explore Events</a>
      </div>
    `;
    return;
  }

  try {
    const data = await apiFetch(`/api/events/${encodeURIComponent(eventId)}`);
    const ev = data.event;
    document.title = `${ev.title} — Campus Connect ABESEC`;

    const isUpcoming = ev.status === 'upcoming';

    // Countdown box markup for upcoming events
    const countdownHtml = isUpcoming
      ? `
        <div class="countdown-box" id="countdown-box">
          <div class="countdown-title">Event Starts In</div>
          <div class="countdown-grid">
            <div class="countdown-unit"><div class="num" id="cd-days">00</div><div class="lbl">Days</div></div>
            <div class="countdown-unit"><div class="num" id="cd-hours">00</div><div class="lbl">Hours</div></div>
            <div class="countdown-unit"><div class="num" id="cd-mins">00</div><div class="lbl">Mins</div></div>
            <div class="countdown-unit"><div class="num" id="cd-secs">00</div><div class="lbl">Secs</div></div>
          </div>
        </div>
      `
      : '';

    // Winners podium for previous events
    let winnersSection = '';
    if (!isUpcoming) {
      const winners = ev.winners || [];
      winnersSection = `
        <section class="card" style="margin-top:20px;">
          <h2 style="font-size:1.25rem; margin-bottom:14px;">🏆 Winners & Highlights Podium</h2>
          ${
            winners.length > 0
              ? `<div class="podium-grid">
                  ${winners
                    .map((w, idx) => {
                      const placeClass = idx === 0 ? 'place-1' : idx === 1 ? 'place-2' : idx === 2 ? 'place-3' : '';
                      return `
                        <div class="winner-card ${placeClass}">
                          <div class="winner-pos">${escapeHtml(w.position || `Highlight ${idx + 1}`)}</div>
                          <div class="winner-name">${escapeHtml(w.name)}</div>
                          <div class="winner-sub">${escapeHtml(w.branch_or_team || w.details || '')}</div>
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
              : `<p class="form-hint">Winners have not been published yet. Admins can update them from the Admin Panel.</p>`
          }
        </section>
      `;
    }

    // Registration / QR ticket panel
    let actionPanel = '';
    if (isUpcoming) {
      if (ev.is_registered && ev.ticket) {
        actionPanel = `
          <div class="alert alert-success">You are registered! Your digital QR pass is ready below.</div>
          <div style="text-align:center; padding:12px 0;">
            <img src="${escapeHtml(ev.ticket.qr_data_url)}" alt="Event QR Ticket"
                 style="width:190px; height:190px; margin:0 auto 12px; border-radius:12px; background:#fff; padding:8px; border:1px solid var(--border);" />
            <div class="ticket-code" style="display:inline-block; margin-bottom:12px;">${escapeHtml(ev.ticket.ticket_code)}</div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              <button type="button" class="btn btn-primary btn-block" id="download-event-qr">Download QR PNG</button>
              <a href="registrations.html" class="btn btn-secondary btn-block">View All My Tickets</a>
            </div>
          </div>
        `;
      } else {
        actionPanel = `
          <p style="font-size:0.9rem; color:var(--text-secondary); margin-bottom:14px;">
            Reserve your spot instantly and receive a unique scannable QR ticket saved in <strong>My Tickets</strong>.
          </p>
          <button type="button" class="btn btn-primary btn-block" id="register-event-btn">Register Now & Get QR Pass</button>
          ${
            safeUrl(ev.registration_link)
              ? `<a href="${escapeHtml(safeUrl(ev.registration_link))}" target="_blank" rel="noopener" class="btn btn-secondary btn-block" style="margin-top:10px;">Official External Link ↗</a>`
              : ''
          }
          <div id="register-feedback" style="margin-top:12px;"></div>
        `;
      }
    } else {
      actionPanel = `
        <div class="alert alert-info" style="margin-bottom:0;">
          This event has already concluded. Check out the winners & highlights podium.
        </div>
      `;
    }

    root.innerHTML = `
      <section class="detail-hero">
        <div class="card-top">
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <span class="badge ${getCategoryBadgeClass(ev.category)}">${escapeHtml(ev.category)}</span>
            <span class="badge ${isUpcoming ? 'badge-upcoming' : 'badge-previous'}">${isUpcoming ? 'Upcoming' : 'Previous'}</span>
          </div>
          <span class="tag-chip">${ev.registration_count} students registered</span>
        </div>
        <h1 style="font-size:clamp(1.65rem, 3.2vw, 2.3rem); font-weight:800; margin-bottom:8px;">
          ${escapeHtml(ev.title)}
        </h1>
        <p style="color:var(--text-secondary); font-size:0.98rem;">
          Hosted by <a href="club-detail.html?slug=${encodeURIComponent(ev.club_slug)}" style="color:var(--primary); font-weight:700;">${escapeHtml(ev.club_name)}</a>
        </p>
      </section>

      <div class="detail-layout">
        <div>
          <section class="card">
            <h2 style="font-size:1.2rem; margin-bottom:10px;">About This Event</h2>
            <p style="color:var(--text-secondary); margin-bottom:20px;">${escapeHtml(ev.description)}</p>
            <div class="form-row">
              <div class="info-item">
                <div class="label">Date & Time</div>
                <div class="value">${escapeHtml(formatDate(ev.event_date, isUpcoming))}</div>
              </div>
              <div class="info-item">
                <div class="label">Venue</div>
                <div class="value">${escapeHtml(ev.venue || 'ABESEC Campus')}</div>
              </div>
              <div class="info-item">
                <div class="label">Hosting Club</div>
                <div class="value"><a href="club-detail.html?slug=${encodeURIComponent(ev.club_slug)}" style="color:var(--primary);">${escapeHtml(ev.club_name)}</a></div>
              </div>
              <div class="info-item">
                <div class="label">Prize Pool / Perks</div>
                <div class="value">${escapeHtml(ev.prize_pool || 'Certificates & Campus Recognition')}</div>
              </div>
            </div>
          </section>

          ${winnersSection}
        </div>

        <aside>
          ${countdownHtml}
          <section class="card" id="event-register-panel">
            <h2 style="font-size:1.15rem; margin-bottom:12px;">${isUpcoming ? 'Registration & QR Pass' : 'Event Status'}</h2>
            ${actionPanel}
          </section>
        </aside>
      </div>
    `;

    // Start live JS countdown timer for upcoming events
    if (isUpcoming) {
      startCountdown(ev.event_date);
    }

    // Bind download button if already registered
    document.getElementById('download-event-qr')?.addEventListener('click', () => {
      downloadQrCode(ev.ticket.qr_data_url, ev.ticket.ticket_code);
    });

    // Bind register button
    const registerBtn = document.getElementById('register-event-btn');
    if (registerBtn) {
      registerBtn.addEventListener('click', async () => {
        if (!getToken()) {
          showToast('Please log in as a student to register.', 'error');
          setTimeout(() => {
            window.location.href = `login.html?next=${encodeURIComponent('event-detail.html?id=' + ev.id)}`;
          }, 700);
          return;
        }

        registerBtn.disabled = true;
        registerBtn.textContent = 'Generating QR Ticket...';
        const feedback = document.getElementById('register-feedback');

        try {
          const result = await apiFetch(`/api/events/${ev.id}/register`, { method: 'POST' });
          showToast(result.message, 'success');

          // Render QR preview immediately
          const panel = document.getElementById('event-register-panel');
          panel.innerHTML = `
            <h2 style="font-size:1.15rem; margin-bottom:12px;">Registration & QR Pass</h2>
            <div class="alert alert-success">Registered successfully! Here is your digital pass.</div>
            <div style="text-align:center; padding:10px 0;">
              <img src="${escapeHtml(result.ticket.qr_data_url)}" alt="Event QR Ticket"
                   style="width:190px; height:190px; margin:0 auto 12px; border-radius:12px; background:#fff; padding:8px; border:1px solid var(--border);" />
              <div class="ticket-code" style="display:inline-block; margin-bottom:12px;">${escapeHtml(result.ticket.ticket_code)}</div>
              <div style="display:flex; flex-direction:column; gap:8px;">
                <button type="button" class="btn btn-primary btn-block" id="new-qr-download">Download QR PNG</button>
                <a href="registrations.html" class="btn btn-secondary btn-block">Go to My Registrations</a>
              </div>
            </div>
          `;
          document.getElementById('new-qr-download').addEventListener('click', () => {
            downloadQrCode(result.ticket.qr_data_url, result.ticket.ticket_code);
          });
        } catch (err) {
          if (feedback) {
            feedback.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
          }
          showToast(err.message, 'error');
          if (err.status === 409) {
            registerBtn.textContent = 'Already Registered ✓';
            registerBtn.disabled = true;
          } else {
            registerBtn.disabled = false;
            registerBtn.textContent = 'Register Now & Get QR Pass';
          }
        }
      });
    }
  } catch (err) {
    root.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}

// Live countdown timer updating every second
function startCountdown(isoDate) {
  const target = new Date(isoDate).getTime();
  const dEl = document.getElementById('cd-days');
  const hEl = document.getElementById('cd-hours');
  const mEl = document.getElementById('cd-mins');
  const sEl = document.getElementById('cd-secs');
  const box = document.getElementById('countdown-box');

  if (!dEl || Number.isNaN(target)) return;

  function tick() {
    const diff = target - Date.now();
    if (diff <= 0) {
      if (box) {
        box.innerHTML = '<div class="countdown-title" style="margin:0;">Event Started / Concluded!</div>';
      }
      return false;
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    dEl.textContent = String(days).padStart(2, '0');
    hEl.textContent = String(hours).padStart(2, '0');
    mEl.textContent = String(mins).padStart(2, '0');
    sEl.textContent = String(secs).padStart(2, '0');
    return true;
  }

  if (tick()) {
    const timer = setInterval(() => {
      if (!tick()) clearInterval(timer);
    }, 1000);
  }
}

// ==================== 3. MY REGISTRATIONS (registrations.html) ====================
async function initRegistrationsPage() {
  const list = document.getElementById('registrations-list');

  if (!getToken()) {
    list.innerHTML = `
      <div class="empty-state">
        <h3>Log in to view your QR tickets</h3>
        <p>Your registered events and downloadable QR passes are saved to your account.</p>
        <a href="login.html?next=registrations.html" class="btn btn-primary" style="margin-top:14px;">Login / Signup</a>
      </div>
    `;
    return;
  }

  try {
    const data = await apiFetch('/api/profile/registrations');
    const regs = data.registrations || [];

    if (regs.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <h3>No event tickets yet</h3>
          <p>Browse upcoming ABESEC events and register to receive your unique QR pass!</p>
          <a href="events.html" class="btn btn-primary" style="margin-top:14px;">Explore Upcoming Events</a>
        </div>
      `;
      return;
    }

    list.innerHTML = regs
      .map(
        (r, i) => `
        <article class="ticket-card">
          <div class="ticket-body">
            <div>
              <div class="card-top">
                <span class="badge ${getCategoryBadgeClass(r.category)}">${escapeHtml(r.category)}</span>
                <span class="badge ${r.status === 'upcoming' ? 'badge-upcoming' : 'badge-previous'}">${escapeHtml(r.status)}</span>
              </div>
              <h3 style="font-size:1.25rem; font-weight:800; margin-bottom:6px;">${escapeHtml(r.title)}</h3>
              <p style="font-size:0.9rem; color:var(--muted); margin-bottom:12px;">
                Hosted by <a href="club-detail.html?slug=${encodeURIComponent(r.club_slug)}" style="color:var(--primary); font-weight:600;">${escapeHtml(r.club_name)}</a>
              </p>
              <div class="card-meta" style="margin-bottom:0;">
                <span>📅 ${escapeHtml(formatDate(r.event_date))}</span>
                <span>📍 ${escapeHtml(r.venue || 'ABESEC Campus')}</span>
                <span>🕒 Registered: ${escapeHtml(formatDate(r.registered_at))}</span>
              </div>
            </div>
            <div style="display:flex; gap:10px; flex-wrap:wrap;">
              <a href="event-detail.html?id=${r.event_id}" class="btn btn-secondary btn-sm">Event Details</a>
              <button type="button" class="btn btn-primary btn-sm dl-ticket-btn" data-index="${i}">Download QR PNG</button>
            </div>
          </div>
          <div class="ticket-qr">
            <img src="${escapeHtml(r.qr_data_url)}" alt="QR Pass for ${escapeHtml(r.title)}" />
            <span class="ticket-code">${escapeHtml(r.ticket_code)}</span>
            <span style="font-size:0.72rem; color:var(--muted);">Show at entry desk</span>
          </div>
        </article>
      `
      )
      .join('');

    list.querySelectorAll('.dl-ticket-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const reg = regs[Number(btn.dataset.index)];
        downloadQrCode(reg.qr_data_url, reg.ticket_code);
      });
    });
  } catch (err) {
    list.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}
