// ==========================================================
// public/js/clubs.js — Clubs Directory & Club Detail Hub Logic
// Handles both clubs.html and club-detail.html cleanly.
// ==========================================================

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('clubs-grid')) {
    initClubsDirectory();
  }
  if (document.getElementById('club-detail-root')) {
    initClubDetailPage();
  }
});

// Helper: Quick social icon pills for club card
function buildQuickSocials(club) {
  const pills = [];
  if (safeUrl(club.website_url)) {
    pills.push(
      `<a class="social-pill" href="${escapeHtml(safeUrl(club.website_url))}" target="_blank" rel="noopener">Web</a>`
    );
  }
  if (safeUrl(club.instagram_url)) {
    pills.push(
      `<a class="social-pill" href="${escapeHtml(safeUrl(club.instagram_url))}" target="_blank" rel="noopener">IG</a>`
    );
  }
  if (safeUrl(club.linkedin_url)) {
    pills.push(
      `<a class="social-pill" href="${escapeHtml(safeUrl(club.linkedin_url))}" target="_blank" rel="noopener">LinkedIn</a>`
    );
  }
  return pills.join('');
}

// ==================== 1. CLUBS DIRECTORY (clubs.html) ====================
function initClubsDirectory() {
  const grid = document.getElementById('clubs-grid');
  const countLabel = document.getElementById('clubs-count');
  const searchInput = document.getElementById('club-search');
  const tabBtns = document.querySelectorAll('#club-category-tabs .tab-btn');

  const params = new URLSearchParams(window.location.search);
  let activeCategory = params.get('category') || 'All';
  let searchTimer = null;

  // Set initial active tab from query param
  tabBtns.forEach((btn) => {
    if (btn.dataset.category === activeCategory) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  async function loadClubs() {
    grid.innerHTML = '<div class="skeleton-text" style="grid-column:1/-1;">Loading ABESEC clubs...</div>';
    try {
      const qs = new URLSearchParams();
      if (activeCategory && activeCategory !== 'All') qs.set('category', activeCategory);
      if (searchInput && searchInput.value.trim()) qs.set('search', searchInput.value.trim());

      const data = await apiFetch(`/api/clubs?${qs.toString()}`);
      const clubs = data.clubs || [];

      if (countLabel) {
        countLabel.textContent = `Showing ${clubs.length} ${clubs.length === 1 ? 'club' : 'clubs'}`;
      }

      if (clubs.length === 0) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3>No clubs matched your filter</h3>
            <p>Try a different keyword or switch back to "All" categories.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = clubs
        .map(
          (club) => `
          <article class="card card-interactive">
            <div class="card-top">
              <span class="badge ${getCategoryBadgeClass(club.category)}">${escapeHtml(club.category)}</span>
              ${club.is_joined ? '<span class="badge badge-upcoming">Joined ✓</span>' : `<span class="tag-chip">${club.member_count} members</span>`}
            </div>
            <h3 class="card-title">${escapeHtml(club.name)}</h3>
            <p class="card-desc">${escapeHtml(club.tagline || club.description.slice(0, 110))}</p>
            <div class="card-meta">
              <span><strong>Lead:</strong> ${escapeHtml(club.student_head)}</span>
              ${club.upcoming_event_count > 0 ? `<span><strong>Upcoming Events:</strong> ${club.upcoming_event_count}</span>` : ''}
            </div>
            <div class="card-footer">
              <div class="social-links">${buildQuickSocials(club)}</div>
              <a href="club-detail.html?slug=${encodeURIComponent(club.slug)}" class="btn btn-primary btn-sm">View Hub →</a>
            </div>
          </article>
        `
        )
        .join('');
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-error" style="grid-column:1/-1;">${escapeHtml(err.message)}</div>`;
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCategory = btn.dataset.category;
      loadClubs();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadClubs, 220);
    });
  }

  loadClubs();
}

// ==================== 2. CLUB DETAIL HUB (club-detail.html) ====================
async function initClubDetailPage() {
  const root = document.getElementById('club-detail-root');
  const params = new URLSearchParams(window.location.search);
  const identifier = params.get('slug') || params.get('id');

  if (!identifier) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Club not specified</h3>
        <p>Please select a club from the ABESEC Clubs Directory.</p>
        <a href="clubs.html" class="btn btn-primary" style="margin-top:14px;">Browse Clubs</a>
      </div>
    `;
    return;
  }

  try {
    const data = await apiFetch(`/api/clubs/${encodeURIComponent(identifier)}`);
    const { club, upcomingEvents, previousEvents } = data;
    document.title = `${club.name} — Campus Connect ABESEC`;

    // Build all direct platform links
    const linksHtml = [];
    if (safeUrl(club.website_url)) {
      const label = club.website_url.includes('abes.ac.in') ? 'Official ABESEC Page' : 'Club Website';
      linksHtml.push(
        `<a class="social-pill" href="${escapeHtml(safeUrl(club.website_url))}" target="_blank" rel="noopener">🌐 ${label}</a>`
      );
    }
    if (safeUrl(club.instagram_url)) {
      linksHtml.push(
        `<a class="social-pill" href="${escapeHtml(safeUrl(club.instagram_url))}" target="_blank" rel="noopener">📸 Instagram</a>`
      );
    }
    if (safeUrl(club.linkedin_url)) {
      linksHtml.push(
        `<a class="social-pill" href="${escapeHtml(safeUrl(club.linkedin_url))}" target="_blank" rel="noopener">💼 LinkedIn</a>`
      );
    }
    (club.other_platforms || []).forEach((item) => {
      if (safeUrl(item.url)) {
        linksHtml.push(
          `<a class="social-pill" href="${escapeHtml(safeUrl(item.url))}" target="_blank" rel="noopener">🔗 ${escapeHtml(item.platform)}</a>`
        );
      }
    });

    const coreTeamHtml =
      club.core_team && club.core_team.length > 0
        ? `<div class="team-grid">
            ${club.core_team
              .map(
                (m) => `
              <div class="team-card">
                <div class="member-name">${escapeHtml(m.name)}</div>
                <div class="member-role">${escapeHtml(m.role)}</div>
              </div>
            `
              )
              .join('')}
          </div>`
        : `<p class="form-hint">Core team roster can be updated anytime via the Admin Panel.</p>`;

    const achievementsHtml =
      club.achievements && club.achievements.length > 0
        ? `<ul style="padding-left:20px; display:flex; flex-direction:column; gap:8px; color:var(--text-secondary);">
            ${club.achievements.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}
          </ul>`
        : `<p class="form-hint">No achievements listed yet. Admins can add milestones from the Admin Panel.</p>`;

    const upcomingHtml =
      upcomingEvents.length > 0
        ? `<div class="grid grid-2">
            ${upcomingEvents
              .map(
                (ev) => `
              <div class="card card-interactive">
                <div class="card-top">
                  <span class="badge badge-upcoming">Upcoming</span>
                  ${ev.prize_pool ? `<span class="tag-chip">${escapeHtml(ev.prize_pool)}</span>` : ''}
                </div>
                <h4 class="card-title">${escapeHtml(ev.title)}</h4>
                <div class="card-meta">
                  <span>📅 ${escapeHtml(formatDate(ev.event_date))}</span>
                  <span>📍 ${escapeHtml(ev.venue || 'ABESEC Campus')}</span>
                </div>
                <a href="event-detail.html?id=${ev.id}" class="btn btn-primary btn-sm">View & Register →</a>
              </div>
            `
              )
              .join('')}
          </div>`
        : `<p class="form-hint">No upcoming events scheduled right now.</p>`;

    const previousHtml =
      previousEvents.length > 0
        ? `<div class="grid grid-2">
            ${previousEvents
              .map(
                (ev) => `
              <div class="card card-interactive">
                <div class="card-top">
                  <span class="badge badge-previous">Previous</span>
                  <span class="tag-chip">${escapeHtml(formatDate(ev.event_date, false))}</span>
                </div>
                <h4 class="card-title">${escapeHtml(ev.title)}</h4>
                <p class="card-desc" style="font-size:0.84rem;">${escapeHtml(
                  ev.winners && ev.winners.length > 0
                    ? `Top Highlight: ${ev.winners[0].position} — ${ev.winners[0].name}`
                    : ev.description.slice(0, 90)
                )}</p>
                <a href="event-detail.html?id=${ev.id}" class="btn btn-secondary btn-sm">View Highlights & Winners</a>
              </div>
            `
              )
              .join('')}
          </div>`
        : `<p class="form-hint">No previous events archived yet.</p>`;

    root.innerHTML = `
      <section class="detail-hero">
        <div class="card-top">
          <span class="badge ${getCategoryBadgeClass(club.category)}">${escapeHtml(club.category)}</span>
          <span class="tag-chip" id="club-member-count">${club.member_count} members on Campus Connect</span>
        </div>
        <h1 style="font-size:clamp(1.65rem, 3.2vw, 2.3rem); font-weight:800; margin-bottom:8px;">
          ${escapeHtml(club.name)}
        </h1>
        <p style="font-size:1.05rem; color:var(--text-secondary); max-width:780px; margin-bottom:20px;">
          ${escapeHtml(club.tagline)}
        </p>
        <div style="display:flex; flex-wrap:wrap; gap:12px; align-items:center;">
          <button type="button" id="join-club-btn" class="btn ${club.is_joined ? 'btn-success' : 'btn-primary'}">
            ${club.is_joined ? 'Joined ✓ (Click to Leave)' : 'Join Club'}
          </button>
          <a href="clubs.html" class="btn btn-secondary">All Clubs</a>
        </div>
      </section>

      <div class="detail-layout">
        <div style="display:flex; flex-direction:column; gap:22px;">
          <section class="card">
            <h2 style="font-size:1.2rem; margin-bottom:10px;">About the Club</h2>
            <p style="color:var(--text-secondary); margin-bottom:16px;">${escapeHtml(club.description || 'No description provided yet.')}</p>
            <div class="tag-row">
              ${(club.interest_tags || []).map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}
            </div>
          </section>

          <section class="card">
            <h2 style="font-size:1.2rem; margin-bottom:12px;">Core Team Members</h2>
            ${coreTeamHtml}
          </section>

          <section class="card">
            <h2 style="font-size:1.2rem; margin-bottom:10px;">Notable Achievements & Highlights</h2>
            ${achievementsHtml}
          </section>

          <section class="card">
            <h2 style="font-size:1.2rem; margin-bottom:14px;">Upcoming Events (${upcomingEvents.length})</h2>
            ${upcomingHtml}
          </section>

          <section class="card">
            <h2 style="font-size:1.2rem; margin-bottom:14px;">Previous Events & Winners (${previousEvents.length})</h2>
            ${previousHtml}
          </section>
        </div>

        <aside style="display:flex; flex-direction:column; gap:20px;">
          <section class="card">
            <h2 style="font-size:1.12rem; margin-bottom:12px;">Leadership & Info</h2>
            <div class="info-list">
              <div class="info-item">
                <div class="label">Faculty Coordinator</div>
                <div class="value">${escapeHtml(club.faculty_coordinator)}</div>
              </div>
              <div class="info-item">
                <div class="label">Student Head / Lead</div>
                <div class="value">${escapeHtml(club.student_head)}</div>
              </div>
              ${
                club.contact_email
                  ? `<div class="info-item">
                      <div class="label">Official Email</div>
                      <div class="value"><a href="mailto:${escapeHtml(club.contact_email)}" style="color:var(--primary);">${escapeHtml(club.contact_email)}</a></div>
                    </div>`
                  : ''
              }
              <div class="info-item">
                <div class="label">Recruitment Process</div>
                <div class="value" style="font-weight:500;">${escapeHtml(club.recruitment_info || 'Updated seasonally via club socials / Admin Panel.')}</div>
              </div>
            </div>
          </section>

          <section class="card">
            <h2 style="font-size:1.12rem; margin-bottom:12px;">Official Links & Socials</h2>
            ${
              linksHtml.length > 0
                ? `<div class="social-links">${linksHtml.join('')}</div>`
                : `<p class="form-hint">No links added yet. Admin can add them anytime.</p>`
            }
          </section>
        </aside>
      </div>
    `;

    // Join / Leave toggle handler
    const joinBtn = document.getElementById('join-club-btn');
    const memberCountEl = document.getElementById('club-member-count');

    joinBtn.addEventListener('click', async () => {
      if (!getToken()) {
        showToast('Please log in first to join clubs.', 'error');
        setTimeout(() => {
          window.location.href = `login.html?next=${encodeURIComponent(window.location.pathname.split('/').pop() + window.location.search)}`;
        }, 700);
        return;
      }

      joinBtn.disabled = true;
      try {
        const result = await apiFetch(`/api/clubs/${club.id}/join`, { method: 'POST' });
        if (result.joined) {
          joinBtn.className = 'btn btn-success';
          joinBtn.textContent = 'Joined ✓ (Click to Leave)';
          showToast(result.message, 'success');
        } else {
          joinBtn.className = 'btn btn-primary';
          joinBtn.textContent = 'Join Club';
          showToast(result.message, 'info');
        }
        memberCountEl.textContent = `${result.member_count} members on Campus Connect`;
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        joinBtn.disabled = false;
      }
    });
  } catch (err) {
    root.innerHTML = `<div class="alert alert-error">${escapeHtml(err.message)}</div>`;
  }
}
