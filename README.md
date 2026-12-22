# Campus Connect — ABESEC All-in-One Clubs & Events Hub

> *"One Campus. Every Club. Every Opportunity."*

A clean, student-friendly full-stack web application uniting all **27 active ABES Engineering College (ABESEC), Ghaziabad** clubs, chapters, and societies with upcoming/previous event tracking, live countdown timers, QR code ticket generation, rule-based club recommendations, and an Admin Panel.

- **One Common User Profile:** Every student signs up once in the `users` table and uses that same profile across all 27 clubs (`club_memberships`) and event QR tickets (`event_registrations`).
- **Dual Database Support:** Runs on **Local SQLite** automatically when developing offline, and switches automatically to **Supabase (PostgreSQL)** when `DATABASE_URL` is set — ready for **Vercel** deployment!

---

## Tech Stack
- **Frontend:** Vanilla HTML5, CSS3 (Flexbox/Grid, CSS Variables, Light/Dark Mode), Vanilla JavaScript (`fetch` API + `localStorage` JWT)
- **Backend:** Node.js + Express.js (Vercel serverless compatible via `api/index.js`)
- **Database:** **Supabase PostgreSQL** (`pg`) in production + **SQLite** (`better-sqlite3`) locally
- **Auth & Security:** `bcrypt` (10 salt rounds), `jsonwebtoken` (7-day JWT), `dotenv`
- **QR Passes:** `qrcode` npm package (base64 PNG tickets)

---

## Local Quick Start (Offline SQLite)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (skip if .env already exists)
cp .env.example .env

# 3. Seed database (Admin + Demo Student + 27 ABESEC Clubs + 21 Events)
npm run seed

# 4. Start the Express server
npm start
```

Open **http://localhost:3000** in your browser.

---

## Deploy with Supabase + Vercel

### Step 1: Set up Supabase PostgreSQL
1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor → New Query**, paste the full contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   - This creates all 5 tables (`users`, `clubs`, `club_memberships`, `events`, `event_registrations`) with foreign keys, `UNIQUE` constraints, and RLS enabled.
3. Go to **Project Settings → Database → Connection string (URI)** and choose **Transaction pooler** (port `6543`). Copy that URI and replace `[YOUR-PASSWORD]` with your Supabase DB password.
4. Seed all 27 ABESEC clubs, 21 events, Admin & Demo Student into Supabase from your laptop:
   ```bash
   DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres" npm run seed
   ```
   *(Because `seed.js` is idempotent, you can safely run it again without creating duplicates.)*

### Step 2: Deploy on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import **`suhanisingh282006/campus-connect`**.
2. Vercel auto-detects `vercel.json` (routes `/api/*` → `api/index.js`, serves `public/` statically).
3. Under **Environment Variables**, add:
   - `JWT_SECRET` = any long random secret string
   - `DATABASE_URL` = your Supabase Transaction Pooler URI from Step 1
4. Click **Deploy**!
5. Visit `https://<your-project>.vercel.app/api/health` — it should return:
   ```json
   { "ok": true, "database": "supabase-postgres" }
   ```

---

## Default Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@abes.ac.in` | `Admin@123` |
| **Demo Student** | `student@abes.ac.in` | `Student@123` |

> Log in via **`/login.html`**, or click the quick-fill demo buttons directly on the login card.

---

## Core 60% Features Implemented
1. **Signup, Login & Role Guards** (`bcrypt` + JWT + Student/Admin roles)
2. **ABESEC Clubs Directory & Rich Club Hub Pages** (All 27 real clubs, category filters, search, socials, leadership, core team JSON, achievements, upcoming/previous events, Join/Joined toggle)
3. **Events Hub** (Upcoming & Previous toggle tabs, search, category & club filters, live JS countdown timer, Winners podium for previous events)
4. **Event Registration + Unique QR Tickets** (Duplicate protection returning `409 Conflict`, unique ticket code `CC-ABES-<eventId>-<userId>-<random>`, downloadable base64 QR PNG in `registrations.html`)
5. **Common Student Profile** (Editable info & interests checklist, joined clubs, registered events — shared across all 27 clubs)
6. **Rule-Based Club Recommendation Engine** (Pure JS tag matching with transparent Match Percentage on Profile & Home page — zero AI API cost)
7. **Admin Panel (`/admin.html`)** (KPI overview, full Club CRUD, Event & Winners CRUD, Event Registrants viewer table)

---

## Project Structure

```text
├── .env.example
├── vercel.json            # Routes /api/* to Vercel serverless function
├── api/
│   └── index.js           # Vercel serverless entry exporting Express app
├── supabase/
│   └── schema.sql         # Copy-paste PostgreSQL schema for Supabase SQL Editor
├── package.json
├── server.js              # Express server (local + Vercel export)
├── database/
│   ├── db.js              # Dual-mode DB layer (Supabase Postgres or local SQLite)
│   └── seed.js            # Idempotent seed for both Postgres & SQLite
├── middleware/
│   └── auth.js            # Async JWT verification + optionalAuth + admin guard
├── routes/
│   ├── authRoutes.js      # Signup, login, current user
│   ├── clubRoutes.js      # List, filter, details, join toggle, admin CRUD
│   ├── eventRoutes.js     # Upcoming/past events, details, register + QR, winners, admin CRUD
│   ├── profileRoutes.js   # Profile, interests update, tickets, rule-based recommendations
│   └── adminRoutes.js     # Admin KPI counts + event registrants list
└── public/                # Static frontend (HTML/CSS/JS)
```

---

## Remaining 40% Roadmap (Phase 2)
- **Admin QR Check-In Scanner** (scan student QR passes at the venue desk and mark attendance)
- **Automated Email Certificates & Event Reminders** (Nodemailer / PDF certificate generator after check-in)
- **Club Gallery & Media Uploads** (Supabase Storage / Multer for event photos, banners, and posters)
- **Real-Time Announcements & Notifications** (push/WebSocket updates for club members)
- **Analytics Charts & CSV Export** (registration trends by branch, year, and club + downloadable sheets)
- **Email Verification & Password Reset** (`@abes.ac.in` OTP / Google OAuth sign-in)
