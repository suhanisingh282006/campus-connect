// ==========================================================
// public/js/admin.js — Admin Panel (Clubs CRUD, Events CRUD,
// Winners Editor & Event Registrants Viewer)
// Protected: non-admins are redirected away automatically.
// ==========================================================

let adminClubs = [];
let adminEvents = [];

document.addEventListener('DOMContentLoaded', () => {
  const user = getCurrentUser();
  if (!getToken() || !user) {
    window.location.href = 'login.html?next=admin.html';
    return;
  }
  if (user.role !== 'admin') {
    showToast('Access denied. Admin login required.', 'error');
    setTimeout(() => (window.location.href = 'index.html'), 700);
    return;
  }

  initAdminTabs();
  loadAdminDashboard();
});

function initAdminTabs() {
  const tabBtns = document.querySelectorAll('#admin-tabs .tab-btn');
  const sections = {
    clubs: document.getElementById('section-clubs'),
    events: document.getElementById('section-events'),
    registrants: document.getElementById('section-registrants')
  };

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      Object.values(sections).forEach((s) => s.classList.add('hidden'));
      sections[btn.dataset.tab]?.classList.remove('hidden');
    });
  });

  // Toggle Club Add Form
  document.getElementById('new-club-btn').addEventListener('click', () => openClubForm(null));
  document.getElementById('cancel-club-form').addEventListener('click', () => {
    document.getElementById('club-form-panel').classList.add('hidden');
  });

  // Toggle Event Add Form
  document.getElementById('new-event-btn').addEventListener('click', () => openEventForm(null));
  document.getElementById('cancel-event-form').addEventListener('click', () => {
    document.getElementById('event-form-panel').classList.add('hidden');
  });

  document.getElementById('admin-club-form').addEventListener('submit', handleClubFormSubmit);
  document.getElementById('admin-event-form').addEventListener('submit', handleEventFormSubmit);
  document.getElementById('reg-event-select').addEventListener('change', loadEventRegistrants);
}

async function loadAdminDashboard() {
  try {
    const [stats, clubsData, eventsData] = await Promise.all([
      apiFetch('/api/admin/stats'),
      apiFetch('/api/clubs'),
      apiFetch('/api/events')
    ]);

    adminClubs = clubsData.clubs || [];
    adminEvents = eventsData.events || [];

    document.getElementById('kpi-clubs').textContent = stats.clubCount;
    document.getElementById('kpi-upcoming').textContent = stats.upcomingEventCount;
    document.getElementById('kpi-previous').textContent = stats.previousEventCount;
    document.getElementById('kpi-students').textContent = stats.studentCount;
    document.getElementById('kpi-registrations').textContent = stats.registrationCount;

    renderClubsTable();
    renderEventsTable();
    populateClubAndEventDropdowns();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== CLUBS MANAGER ====================
function renderClubsTable() {
  const tbody = document.getElementById('admin-clubs-tbody');
  if (adminClubs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No clubs found.</td></tr>';
    return;
  }

  tbody.innerHTML = adminClubs
    .map(
      (c) => `
      <tr>
        <td>
          <strong>${escapeHtml(c.name)}</strong>
          <div class="form-hint">${escapeHtml(c.slug)}</div>
        </td>
        <td><span class="badge ${getCategoryBadgeClass(c.category)}">${escapeHtml(c.category)}</span></td>
        <td>${escapeHtml(c.student_head)}</td>
        <td>${c.member_count}</td>
        <td>
          <div class="table-actions">
            <a href="club-detail.html?slug=${encodeURIComponent(c.slug)}" class="btn btn-secondary btn-sm" target="_blank">View</a>
            <button type="button" class="btn btn-primary btn-sm edit-club-btn" data-id="${c.id}">Edit</button>
            <button type="button" class="btn btn-danger btn-sm del-club-btn" data-id="${c.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.edit-club-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const club = adminClubs.find((c) => c.id === Number(btn.dataset.id));
      openClubForm(club);
    });
  });

  tbody.querySelectorAll('.del-club-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const club = adminClubs.find((c) => c.id === Number(btn.dataset.id));
      if (!confirm(`Delete "${club.name}" and all its events? This cannot be undone.`)) return;
      try {
        const res = await apiFetch(`/api/clubs/${club.id}`, { method: 'DELETE' });
        showToast(res.message, 'success');
        loadAdminDashboard();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function openClubForm(club) {
  const panel = document.getElementById('club-form-panel');
  const title = document.getElementById('club-form-title');
  panel.classList.remove('hidden');
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  title.textContent = club ? `Edit Club: ${club.name}` : 'Add New ABESEC Club';
  document.getElementById('club-id').value = club ? club.id : '';
  document.getElementById('club-name').value = club ? club.name : '';
  document.getElementById('club-category').value = club ? club.category : 'Technical';
  document.getElementById('club-tagline').value = club ? club.tagline : '';
  document.getElementById('club-description').value = club ? club.description : '';
  document.getElementById('club-tags').value = club ? club.interest_tags_raw : '';
  document.getElementById('club-faculty').value = club ? club.faculty_coordinator : '';
  document.getElementById('club-head').value = club ? club.student_head : '';
  document.getElementById('club-email').value = club ? club.contact_email : '';
  document.getElementById('club-website').value = club ? club.website_url : '';
  document.getElementById('club-instagram').value = club ? club.instagram_url : '';
  document.getElementById('club-linkedin').value = club ? club.linkedin_url : '';
  document.getElementById('club-recruitment').value = club ? club.recruitment_info : '';
  document.getElementById('club-core-team').value = JSON.stringify(
    club ? club.core_team : [],
    null,
    2
  );
  document.getElementById('club-other-platforms').value = JSON.stringify(
    club ? club.other_platforms : [],
    null,
    2
  );
  document.getElementById('club-achievements').value = JSON.stringify(
    club ? club.achievements : [],
    null,
    2
  );
}

async function handleClubFormSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('club-id').value;

  let coreTeam, otherPlatforms, achievements;
  try {
    coreTeam = JSON.parse(document.getElementById('club-core-team').value || '[]');
    otherPlatforms = JSON.parse(document.getElementById('club-other-platforms').value || '[]');
    achievements = JSON.parse(document.getElementById('club-achievements').value || '[]');
  } catch {
    showToast('Invalid JSON in Core Team, Other Platforms, or Achievements field.', 'error');
    return;
  }

  const payload = {
    name: document.getElementById('club-name').value.trim(),
    category: document.getElementById('club-category').value,
    tagline: document.getElementById('club-tagline').value.trim(),
    description: document.getElementById('club-description').value.trim(),
    interest_tags: document.getElementById('club-tags').value.trim(),
    faculty_coordinator: document.getElementById('club-faculty').value.trim(),
    student_head: document.getElementById('club-head').value.trim(),
    contact_email: document.getElementById('club-email').value.trim(),
    website_url: document.getElementById('club-website').value.trim(),
    instagram_url: document.getElementById('club-instagram').value.trim(),
    linkedin_url: document.getElementById('club-linkedin').value.trim(),
    recruitment_info: document.getElementById('club-recruitment').value.trim(),
    core_team: coreTeam,
    other_platforms: otherPlatforms,
    achievements
  };

  try {
    const res = id
      ? await apiFetch(`/api/clubs/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await apiFetch('/api/clubs', { method: 'POST', body: JSON.stringify(payload) });

    showToast(res.message, 'success');
    document.getElementById('club-form-panel').classList.add('hidden');
    loadAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== EVENTS MANAGER ====================
function populateClubAndEventDropdowns() {
  const clubSelect = document.getElementById('event-club-id');
  if (clubSelect) {
    clubSelect.innerHTML = adminClubs
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
      .join('');
  }

  const regEventSelect = document.getElementById('reg-event-select');
  if (regEventSelect) {
    const prevValue = regEventSelect.value;
    regEventSelect.innerHTML =
      '<option value="">-- Select an Event --</option>' +
      adminEvents
        .map(
          (ev) =>
            `<option value="${ev.id}">${escapeHtml(ev.title)} (${ev.registration_count} registered)</option>`
        )
        .join('');
    if (prevValue) regEventSelect.value = prevValue;
  }
}

function renderEventsTable() {
  const tbody = document.getElementById('admin-events-tbody');
  if (adminEvents.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No events found.</td></tr>';
    return;
  }

  tbody.innerHTML = adminEvents
    .map(
      (ev) => `
      <tr>
        <td>
          <strong>${escapeHtml(ev.title)}</strong>
          <div class="form-hint">${escapeHtml(ev.venue || 'ABESEC Campus')}</div>
        </td>
        <td>${escapeHtml(ev.club_name)}</td>
        <td><span class="badge ${ev.status === 'upcoming' ? 'badge-upcoming' : 'badge-previous'}">${escapeHtml(ev.status)}</span></td>
        <td>${escapeHtml(formatDate(ev.event_date, false))}</td>
        <td>${ev.registration_count}</td>
        <td>
          <div class="table-actions">
            <a href="event-detail.html?id=${ev.id}" class="btn btn-secondary btn-sm" target="_blank">View</a>
            <button type="button" class="btn btn-primary btn-sm edit-event-btn" data-id="${ev.id}">Edit / Winners</button>
            <button type="button" class="btn btn-danger btn-sm del-event-btn" data-id="${ev.id}">Delete</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');

  tbody.querySelectorAll('.edit-event-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ev = adminEvents.find((item) => item.id === Number(btn.dataset.id));
      openEventForm(ev);
    });
  });

  tbody.querySelectorAll('.del-event-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ev = adminEvents.find((item) => item.id === Number(btn.dataset.id));
      if (!confirm(`Delete event "${ev.title}"? This will also remove its registrations.`)) return;
      try {
        const res = await apiFetch(`/api/events/${ev.id}`, { method: 'DELETE' });
        showToast(res.message, 'success');
        loadAdminDashboard();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

function toLocalDatetimeInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function openEventForm(ev) {
  const panel = document.getElementById('event-form-panel');
  const title = document.getElementById('event-form-title');
  panel.classList.remove('hidden');
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });

  title.textContent = ev ? `Edit Event & Winners: ${ev.title}` : 'Add New Event';
  document.getElementById('event-id').value = ev ? ev.id : '';
  document.getElementById('event-title').value = ev ? ev.title : '';
  document.getElementById('event-club-id').value = ev ? ev.club_id : adminClubs[0]?.id || '';
  document.getElementById('event-category').value = ev ? ev.category : 'Technical';
  document.getElementById('event-status').value = ev ? ev.status : 'upcoming';
  document.getElementById('event-date').value = ev ? toLocalDatetimeInput(ev.event_date) : '';
  document.getElementById('event-venue').value = ev ? ev.venue : '';
  document.getElementById('event-prize').value = ev ? ev.prize_pool : '';
  document.getElementById('event-ext-link').value = ev ? ev.registration_link : '';
  document.getElementById('event-description').value = ev ? ev.description : '';
  document.getElementById('event-winners').value = JSON.stringify(
    ev ? ev.winners : [],
    null,
    2
  );
}

async function handleEventFormSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('event-id').value;

  let winners;
  try {
    winners = JSON.parse(document.getElementById('event-winners').value || '[]');
  } catch {
    showToast('Invalid JSON in Event Winners field.', 'error');
    return;
  }

  const rawDate = document.getElementById('event-date').value;
  const isoDate = rawDate ? new Date(rawDate).toISOString() : '';

  const payload = {
    title: document.getElementById('event-title').value.trim(),
    club_id: Number(document.getElementById('event-club-id').value),
    category: document.getElementById('event-category').value,
    status: document.getElementById('event-status').value,
    event_date: isoDate,
    venue: document.getElementById('event-venue').value.trim(),
    prize_pool: document.getElementById('event-prize').value.trim(),
    registration_link: document.getElementById('event-ext-link').value.trim(),
    description: document.getElementById('event-description').value.trim(),
    winners
  };

  try {
    const res = id
      ? await apiFetch(`/api/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
      : await apiFetch('/api/events', { method: 'POST', body: JSON.stringify(payload) });

    showToast(res.message, 'success');
    document.getElementById('event-form-panel').classList.add('hidden');
    loadAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ==================== REGISTRATIONS VIEWER ====================
async function loadEventRegistrants() {
  const eventId = document.getElementById('reg-event-select').value;
  const meta = document.getElementById('reg-event-meta');
  const tbody = document.getElementById('admin-reg-tbody');

  if (!eventId) {
    meta.textContent = 'Select an event above to view registered students.';
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted);">No event selected.</td></tr>';
    return;
  }

  tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Loading registrants...</td></tr>';
  try {
    const data = await apiFetch(`/api/admin/events/${eventId}/registrations`);
    meta.textContent = `${data.event.title} (${data.event.club_name}) — Total Registered: ${data.total}`;

    if (data.registrants.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--muted);">No students registered for this event yet.</td></tr>';
      return;
    }

    tbody.innerHTML = data.registrants
      .map(
        (r) => `
        <tr>
          <td><strong>${escapeHtml(r.name)}</strong></td>
          <td>${escapeHtml(r.email)}</td>
          <td>${escapeHtml(r.branch || '—')}</td>
          <td>${escapeHtml(r.year || '—')}</td>
          <td><span class="ticket-code">${escapeHtml(r.ticket_code)}</span></td>
          <td>${escapeHtml(formatDate(r.registered_at))}</td>
        </tr>
      `
      )
      .join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="color:var(--danger); text-align:center;">${escapeHtml(err.message)}</td></tr>`;
  }
}
