# Campus Connect — ABESEC All-in-One Clubs & Events Hub

> *"One Campus. Every Club. Every Opportunity."*

A clean, student-friendly full-stack web application uniting all **27 active ABES Engineering College (ABESEC), Ghaziabad** clubs, chapters, and societies with upcoming/previous event tracking, live countdown timers, QR code ticket generation, rule-based club recommendations, and an Admin Panel.

---

## Tech Stack
- **Frontend:** Vanilla HTML5, CSS3 (Flexbox/Grid, CSS Variables, Light/Dark Mode), Vanilla JavaScript (`fetch` API + `localStorage` JWT)
- **Backend:** Node.js + Express.js
- **Database:** SQLite via `better-sqlite3`
- **Auth & Security:** `bcrypt` (10 salt rounds), `jsonwebtoken` (7-day JWT), `dotenv`
- **QR Passes:** `qrcode` npm package (base64 PNG tickets)

---

## Quick Start (Terminal Commands)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (skip if .env already exists)
cp .env.example .env

# 3. Seed SQLite database (Admin + Demo Student + 27 ABESEC Clubs + 21 Events)
npm run seed

# 4. Start the Express server
npm start
```

Open **http://localhost:3000** in your browser.

---

## Default Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@abes.ac.in` | `Admin@123` |
| **Demo Student** | `student@abes.ac.in` | `Student@123` |

> You can log in via **`/login.html`**, or click the quick-fill demo buttons directly on the login card.

---

## Core 60% Features Implemented
1. **Signup, Login & Role Guards** (`bcrypt` + JWT + Student/Admin roles)
2. **ABESEC Clubs Directory & Rich Club Hub Pages** (All 27 real clubs, category filters, search, socials, leadership, core team JSON, achievements, upcoming/previous events, Join/Joined toggle)
3. **Events Hub** (Upcoming & Previous toggle tabs, search, category & club filters, live JS countdown timer, Winners podium for previous events)
4. **Event Registration + Unique QR Tickets** (Duplicate protection returning `409 Conflict`, unique ticket code `CC-ABES-<eventId>-<userId>-<random>`, downloadable base64 QR PNG in `registrations.html`)
5. **Student Profile** (Editable info & interests checklist, joined clubs, registered events)
6. **Rule-Based Club Recommendation Engine** (Pure JS tag matching with transparent Match Percentage on Profile & Home page — zero AI API cost)
7. **Admin Panel (`/admin.html`)** (KPI overview, full Club CRUD, Event & Winners CRUD, Event Registrants viewer table)

---

## Project Structure

```text
├── .env.example
├── package.json
├── server.js
├── database/
│   ├── db.js              # SQLite connection + schema creation
│   └── seed.js            # Seeds default admin, demo student, 27 ABESEC clubs & 21 events
├── middleware/
│   └── auth.js            # JWT verification + optionalAuth + admin role guard
├── routes/
│   ├── authRoutes.js      # Signup, login, current user
│   ├── clubRoutes.js      # List, filter, details, join toggle, admin CRUD
│   ├── eventRoutes.js     # Upcoming/past events, details, register + QR, winners, admin CRUD
│   ├── profileRoutes.js   # Profile, interests update, tickets, rule-based recommendations
│   └── adminRoutes.js     # Admin KPI counts + event registrants list
└── public/
    ├── index.html         # Landing page + Highlights + Quick Filter
    ├── login.html         # Student/Admin Login & Signup toggle
    ├── clubs.html         # 27 ABESEC Clubs directory
    ├── club-detail.html   # Full club profile hub
    ├── events.html        # Upcoming & Previous events hub
    ├── event-detail.html  # Countdown timer, Register, QR preview & Winners podium
    ├── registrations.html # My Registrations & downloadable QR tickets
    ├── profile.html       # Student profile, joined clubs & recommendations
    ├── admin.html         # Admin Control Panel
    ├── css/style.css
    └── js/
        ├── api.js
        ├── auth.js
        ├── clubs.js
        ├── events.js
        ├── profile.js
        └── admin.js
```

---

## Remaining 40% Roadmap (Phase 2)
The codebase includes clean `// TODO (Phase 2 - 40%)` markers where these features plug in next:
- **Admin QR Check-In Scanner** (scan student QR passes at the venue desk and mark attendance)
- **Automated Email Certificates & Event Reminders** (Nodemailer / PDF certificate generator after check-in)
- **Club Gallery & Media Uploads** (upload event photos, banners, and posters via Multer)
- **Real-Time Announcements & Notifications** (push/WebSocket updates for club members)
- **Analytics Charts & CSV Export** (registration trends by branch, year, and club + downloadable registrant sheets)
- **Email Verification & Password Reset** (`@abes.ac.in` OTP / Google OAuth sign-in)
