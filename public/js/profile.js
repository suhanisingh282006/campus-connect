// ==========================================================
// public/js/profile.js — Student Profile, Interests Selector &
// Rule-Based Club Recommendation Engine UI (also powers Home page recs)
// ==========================================================

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('profile-root')) {
    initProfilePage();
  }
  if (document.getElementById('home-stats')) {
    initHomePage();
  }
});

// Helper: Render recommendation cards cleanly
function renderRecommendationCards(recs) {
  return recs
    .map(
      (club) => `
      <article class="card card-interactive">
        <div class="card-top">
          <span class="badge ${getCategoryBadgeClass(club.category)}">${escapeHtml(club.category)}</span>
          <span class="badge badge-match">${club.match_percentage}% Match</span>
        </div>
        <h3 class="card-title">${escapeHtml(club.name)}</h3>
        <p class="card-desc">${escapeHtml(club.tagline)}</p>
        <div class="tag-row" style="margin-bottom:14px;">
          ${(club.matched_tags || []).map((t) => `<span class="tag-chip matched">✓ ${escapeHtml(t)}</span>`).join('')}
        </div>
        <div class="card-footer">
          ${
            club.is_joined
              ? '<span class="badge badge-upcoming">Joined ✓</span>'
              : `<span class="tag-chip">${club.member_count} members</span>`
          }
          <a href="club-detail.html?slug=${encodeURIComponent(club.slug)}" class="btn btn-primary btn-sm">View Hub →</a>
        </div>
      </article>
    `
    )
    .join('');
}

// ==================== 1. LANDING PAGE (index.html) ====================
async function initHomePage() {
  // Load campus stats
  try {
    const stats = await apiFetch('/api/stats');
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    set('stat-clubs', stats.clubCount);
    set('stat-upcoming', stats.upcomingEventCount);
    set('stat-previous', stats.previousEventCount);
    set('stat-regs', stats.registrationCount);

    set('cat-count-technical', stats.categoryCounts?.Technical || 0);
    set('cat-count-cultural', stats.categoryCounts?.Cultural || 0);
    set('cat-count-sports', stats.categoryCounts?.Sports || 0);
    set('cat-count-social', stats.categoryCounts?.['Social Service'] || 0);
  } catch (err) {
    console.warn('Stats load failed:', err.message);
  }

  // Load 3 upcoming highlighted events
  const eventsContainer = document.getElementById('home-upcoming-events');
  if (eventsContainer) {
    try {
      const data = await apiFetch('/api/events?status=upcoming');
      const topEvents = (data.events || []).slice(0, 3);
      eventsContainer.innerHTML =
        topEvents.length > 0
          ? topEvents
              .map(
                (ev) => `
              <article class="card card-interactive">
                <div class="card-top">
                  <span class="badge ${getCategoryBadgeClass(ev.category)}">${escapeHtml(ev.category)}</span>
                  <span class="badge badge-upcoming">Upcoming</span>
                </div>
                <h3 class="card-title">${escapeHtml(ev.title)}</h3>
                <div class="card-meta">
                  <span>🏛️ ${escapeHtml(ev.club_name)}</span>
                  <span>📅 ${escapeHtml(formatDate(ev.event_date))}</span>
                  <span>📍 ${escapeHtml(ev.venue || 'ABESEC Campus')}</span>
                </div>
                <a href="event-detail.html?id=${ev.id}" class="btn btn-primary btn-sm">Details & Register →</a>
              </article>
            `
              )
              .join('')
          : '<div class="empty-state" style="grid-column:1/-1;"><p>No upcoming events right now.</p></div>';
    } catch (err) {
      eventsContainer.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  // Load personalized club recommendations (if logged in)
  const recSection = document.getElementById('home-recommendations-section');
  const recGrid = document.getElementById('home-recommendations-grid');
  if (recSection && recGrid && getToken()) {
    try {
      const recData = await apiFetch('/api/profile/recommendations');
      if (recData.recommendations && recData.recommendations.length > 0) {
        recSection.classList.remove('hidden');
        recGrid.innerHTML = renderRecommendationCards(recData.recommendations.slice(0, 3));
      }
    } catch {
      // Guest or expired token: silently hide
    }
  }
}

// ==================== 2. STUDENT PROFILE (profile.html) ====================
async function initProfilePage() {
  const root = document.getElementById('profile-root');

  if (!getToken()) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Please log in to view your Profile</h3>
        <p>Manage your interests, see joined clubs, QR tickets, and personalized club matches.</p>
        <a href="login.html?next=profile.html" class="btn btn-primary" style="margin-top:14px;">Login / Signup</a>
      </div>
    `;
    return;
  }

  async function loadProfileAndRecs() {
    try {
      const [profileData, recData] = await Promise.all([
        apiFetch('/api/profile'),
        apiFetch('/api/profile/recommendations')
      ]);

      const { user, joinedClubs, registrations } = profileData;
      const recs = recData.recommendations || [];

      const interestsHtml = INTEREST_OPTIONS.map((opt) => {
        const checked = user.interests.includes(opt.value) ? 'checked' : '';
        return `
          <label class="check-pill">
            <input type="checkbox" name="profile-interests" value="${escapeHtml(opt.value)}" ${checked} />
            <span>${escapeHtml(opt.label)}</span>
          </label>
        `;
      }).join('');

      const joinedClubsHtml =
        joinedClubs.length > 0
          ? `<div class="grid grid-2">
              ${joinedClubs
                .map(
                  (c) => `
                <div class="card card-interactive">
                  <div class="card-top">
                    <span class="badge ${getCategoryBadgeClass(c.category)}">${escapeHtml(c.category)}</span>
                    <span class="badge badge-upcoming">Member</span>
                  </div>
                  <h4 class="card-title">${escapeHtml(c.name)}</h4>
                  <p class="card-desc" style="font-size:0.84rem;">${escapeHtml(c.tagline)}</p>
                  <a href="club-detail.html?slug=${encodeURIComponent(c.slug)}" class="btn btn-secondary btn-sm">Open Club Hub →</a>
                </div>
              `
                )
                .join('')}
            </div>`
          : `<div class="empty-state"><p>You haven't joined any clubs yet.</p><a href="clubs.html" class="btn btn-primary btn-sm" style="margin-top:10px;">Explore 27 ABESEC Clubs</a></div>`;

      const regsHtml =
        registrations.length > 0
          ? `<div class="info-list">
              ${registrations
                .map(
                  (r) => `
                <div class="info-item" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                  <div>
                    <div class="value">${escapeHtml(r.title)}</div>
                    <div class="form-hint">${escapeHtml(r.club_name)} · ${escapeHtml(formatDate(r.event_date))} · Ticket: <strong>${escapeHtml(r.ticket_code)}</strong></div>
                  </div>
                  <a href="registrations.html" class="btn btn-primary btn-sm">View QR Pass</a>
                </div>
              `
                )
                .join('')}
            </div>`
          : `<div class="empty-state"><p>No event registrations yet.</p><a href="events.html" class="btn btn-primary btn-sm" style="margin-top:10px;">Browse Upcoming Events</a></div>`;

      const recsHtml =
        recs.length > 0
          ? `<div class="grid grid-3">${renderRecommendationCards(recs)}</div>`
          : `<div class="empty-state"><p>${escapeHtml(recData.message)}</p></div>`;

      root.innerHTML = `
        <section class="detail-hero">
          <div class="card-top">
            <span class="badge badge-technical">${escapeHtml(user.role.toUpperCase())}</span>
            ${user.role === 'admin' ? '<a href="admin.html" class="btn btn-primary btn-sm">Open Admin Panel →</a>' : ''}
          </div>
          <h1 style="font-size:clamp(1.6rem, 3vw, 2.2rem); font-weight:800; margin-bottom:4px;">${escapeHtml(user.name)}</h1>
          <p style="color:var(--muted);">
            ${escapeHtml(user.email)} · ${escapeHtml(user.branch || 'Branch not set')} · ${escapeHtml(user.year || 'Year not set')}
          </p>
          <div class="grid grid-3" style="margin-top:20px;">
            <div class="kpi-card"><div class="kpi-val">${joinedClubs.length}</div><div class="kpi-lbl">Joined Clubs</div></div>
            <div class="kpi-card"><div class="kpi-val">${registrations.length}</div><div class="kpi-lbl">Registered Events</div></div>
            <div class="kpi-card"><div class="kpi-val">${recs.length}</div><div class="kpi-lbl">Recommended Matches</div></div>
          </div>
        </section>

        <section class="card section">
          <h2 style="font-size:1.22rem; margin-bottom:6px;">Your Interests & Profile Info</h2>
          <p class="form-hint" style="margin-bottom:14px;">Update your interests below to instantly recalculate your rule-based club match percentages.</p>
          <form id="interests-form">
            <div class="form-row" style="margin-bottom:12px;">
              <div class="form-group">
                <label for="prof-name">Full Name</label>
                <input class="input" id="prof-name" value="${escapeHtml(user.name)}" required />
              </div>
              <div class="form-row">
                <div class="form-group">
                  <label for="prof-branch">Branch</label>
                  <input class="input" id="prof-branch" value="${escapeHtml(user.branch || '')}" placeholder="CSE / IT / ECE" />
                </div>
                <div class="form-group">
                  <label for="prof-year">Year</label>
                  <input class="input" id="prof-year" value="${escapeHtml(user.year || '')}" placeholder="2nd Year" />
                </div>
              </div>
            </div>
            <div class="form-group">
              <label>Select Your Interests</label>
              <div class="checkbox-grid">${interestsHtml}</div>
            </div>
            <button type="submit" class="btn btn-primary">Save & Refresh Recommendations</button>
          </form>
        </section>

        <section class="section">
          <div class="section-head">
            <div>
              <h2>Recommended Clubs For You</h2>
              <p>Rule-based match score calculated from your selected interests vs. club tags</p>
            </div>
          </div>
          ${recsHtml}
        </section>

        <div class="detail-layout">
          <section class="card">
            <div class="section-head" style="margin-bottom:12px;">
              <h2 style="font-size:1.2rem;">Joined Clubs (${joinedClubs.length})</h2>
              <a href="clubs.html" class="btn btn-secondary btn-sm">Browse All</a>
            </div>
            ${joinedClubsHtml}
          </section>

          <section class="card">
            <div class="section-head" style="margin-bottom:12px;">
              <h2 style="font-size:1.2rem;">My Registered Events</h2>
              <a href="registrations.html" class="btn btn-secondary btn-sm">All Tickets</a>
            </div>
            ${regsHtml}
          </section>
        </div>
      `;

      document.getElementById('interests-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const selected = Array.from(
          document.querySelectorAll('input[name="profile-interests"]:checked')
        ).map((el) => el.value);

        const payload = {
          name: document.getElementById('prof-name').value.trim(),
          branch: document.getElementById('prof-branch').value.trim(),
          year: document.getElementById('prof-year').value.trim(),
          interests: selected
        };

        try {
          const updated = await apiFetch('/api/profile/interests', {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
          localStorage.setItem(USER_KEY, JSON.stringify(updated.user));
          showToast(updated.message, 'success');
          loadProfileAndRecs();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    } catch (err) {
      root.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
    }
  }

  loadProfileAndRecs();
}
