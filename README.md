<div align="center">

<img src="apps/web/src/app/icon.svg" width="84" height="84" alt="Mentor Bridge logo" />

# Mentor Bridge

**Verified alumni mentorship for institutions — mentoring that respects everyone's time.**

[![Live demo](https://img.shields.io/badge/Live%20demo-mentorbridge.antideploy.app-F97316?style=for-the-badge)](https://mentorbridge.antideploy.app)

[![Node](https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tests](https://img.shields.io/badge/tests-136%20passing-28B44C?style=flat-square&logo=vitest&logoColor=white)](#testing)

[Features](#features) · [Screenshots](#screenshots) · [Tech stack](#tech-stack) · [Quick start](#quick-start) · [Demo accounts](#demo-accounts) · [Deployment](#deployment) · [API](docs/API.md)

<br />

<img src="docs/screenshots/landing.png" alt="Mentor Bridge landing page" width="900" />

</div>

<br />

Mentor Bridge connects students with alumni of their own institution. Alumni are **verified against institutional records** before students can see them, students get **ranked matches with the reasons spelled out**, and the whole relationship — request, sessions, goals, feedback — happens on the platform. Mentors' time is protected, and **nobody's email or phone number ever changes hands**.

## Features

| | |
|---|---|
| 🎓 **Students** | Career profile with a strength score, mentors ranked by fit with plain-language reasons, only mentors with open capacity, requests that are always answered, a live session countdown with one-tap Join, goals, action items and feedback. |
| 🤝 **Alumni mentors** | Verification against the alumni register, hard limits on mentees and open requests, a pause switch, a keyboard-driven inbox, optional paid sessions, and contact details that are never shown. |
| 🏛️ **Institutions** | A verification queue with field-by-field comparison and audit trail, weekly engagement health checks with automatic nudges, mentor-load warnings, and programme and placement reports with no personal data. |

**Session flow:** a student proposes times → the mentor confirms their availability → the student pays (if the mentor charges a fee) → the session is scheduled with a video link and calendar file.

**Privacy by design:** alumni contact details never reach a student, in any API response or socket message. Contact details typed into messages are hidden before they are saved. This is enforced in layers and proven by a test that calls every API route. See [`docs/PRIVACY.md`](docs/PRIVACY.md).

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/student-home.png" alt="Student home" /><p align="center"><b>Student home</b><br/>Next-session countdown, requests and matches</p></td>
    <td width="50%"><img src="docs/screenshots/find-mentor.png" alt="Find a mentor" /><p align="center"><b>Find a mentor</b><br/>Ranked by fit, with reasons</p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/mentor-home.png" alt="Mentor home" /><p align="center"><b>Mentor home</b><br/>Keyboard inbox and capacity</p></td>
    <td width="50%"><img src="docs/screenshots/admin-overview.png" alt="Programme overview" /><p align="center"><b>Programme overview</b><br/>Verification, engagement and capacity</p></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/analytics.png" alt="Programme report" /><p align="center"><b>Programme report</b><br/>Mentoring and placement analytics, no personal data</p></td>
  </tr>
</table>

## Tech stack

<p>
  <img src="https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Framer_Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/GSAP-88CE02?style=for-the-badge&logo=greensock&logoColor=black" alt="GSAP" />
</p>
<p>
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
  <img src="https://img.shields.io/badge/Razorpay-0C2451?style=for-the-badge&logo=razorpay&logoColor=white" alt="Razorpay" />
</p>
<p>
  <img src="https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=githubactions&logoColor=white" alt="GitHub Actions" />
</p>

```
apps/
  api/   Express + Mongoose + Socket.IO   (port 4000)  services, routes, jobs, privacy layer, tests
  web/   Next.js App Router + Tailwind   (port 3000)  public pages and the signed-in app for each role
deploy/  single-container start script
docs/    API and privacy reference
```

## Quick start

**Requires** [Node.js 20+](https://nodejs.org) and Git. No database to install.

```bash
git clone https://github.com/mohitchauhan21/Alumni-Connect.git
cd Alumni-Connect
npm install
npm run dev
```

Open **http://localhost:3000**. The API runs on http://localhost:4000/api.

On first start, with no `MONGODB_URI` set, the API launches an **embedded MongoDB** (downloaded once and cached) and loads demo data automatically. To use MongoDB Atlas instead, set `MONGODB_URI` in `apps/api/.env`.

Everything else works locally without credentials: emails are written to `apps/api/outbox/`, sessions get an `.ics` download and a Jitsi video room, and payments use a built-in test gateway. All settings are documented in [`apps/api/.env.example`](apps/api/.env.example) and [`apps/web/.env.example`](apps/web/.env.example).

## Demo accounts

Every demo account uses the password **`Demo@1234`**. The sign-in page's **Try a demo account** panel fills them in for you.

| Email | Role | Try this |
|---|---|---|
| `student@demo.edu` | Student | **Find a mentor** → open a mentor → **Request mentorship**, then propose session times from the mentorship's **Sessions** tab. |
| `mentor@demo.edu` | Verified mentor | Accept or decline requests, confirm the times a student proposes, set capacity and fees. |
| `newalumni@demo.edu` | Unverified alumna | **Profile & verification**: submit roll number `2018CS901`, name *Rhea Kapoor*, year 2018 for an exact record match. |
| `aro@demo.edu` | Alumni Relations Officer | Verification queue, engagement health, mentor capacity, programme report. |
| `placement@demo.edu` | Placement Officer | Read-only programme and placement report. |
| `admin@demo.edu` | Administrator | Programme settings, payments and refunds, users, audit log. |

In the test payment gateway, card `4242 4242 4242 4242` pays and `4000 0000 0000 0002` is declined.

## Testing

```bash
npm test            # API test suite (vitest + supertest + in-memory MongoDB)
npm run typecheck   # TypeScript checks for both apps
```

The suite includes an exhaustive privacy test that lists every Express route, calls each one as a student, and searches every response and socket payload for alumni contact data.

## Deployment

- **Hosted demo:** the root `Dockerfile` runs the API and website in one container, deployed on [Antideploy](https://antideploy.com).
- **Docker Compose** (database, API, worker, website): `docker compose up --build`, with `JWT_SECRET`, `DATA_ENCRYPTION_KEY`, `WEB_ORIGIN`, `PUBLIC_API_URL`, `SMTP_URL` and `MAIL_FROM` in a `.env` beside `docker-compose.yml`. Then create the first admin:

  ```bash
  docker compose exec api node apps/api/dist/seed/bootstrap.js --admin-email you@college.edu
  ```

- **Any other host:** `npm run build`, then run `node apps/api/dist/index.js` and `npm run start -w apps/web` behind one HTTPS domain.

In production the API checks its settings at startup and refuses to run if a required value is missing or still a development default. Production never loads demo data.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and website with hot reload |
| `npm run seed` | **Wipes** the configured database and loads demo data (development only) |
| `npm run bootstrap -w apps/api -- --admin-email …` | First-run setup for a real database |
| `npm test` · `npm run typecheck` · `npm run build` | Tests, type checks, production builds |

## Documentation

- [API reference](docs/API.md)
- [Privacy statement](docs/PRIVACY.md)

<div align="center">
<sub>Built for P11, Track J — verified alumni mentorship matching and engagement.</sub>
</div>
