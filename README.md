# EduPilot AI — Education & Institutional Administration (Demo 14)

A deployable, end-to-end demo of an AI-assisted platform for colleges and training institutions: admissions, student records, timetables, attendance, learning, assessment, fees and student support, with five AI assistants that cite their sources and leave every decision with staff.

> **Demo environment — synthetic data.** “Aster Ridge College” and every person, record and payment in it are fictional. No real email, SMS or payment integrations are connected.

## Quick start

```bash
npm install
npm run build
npm start            # http://localhost:3200
```

`npm run dev` starts a dev server on the same port.

### Environment

| Variable | Required | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | No | Turns on live AI (Claude Opus 5.5). Without it, the assistants run in a clearly labelled **offline rules mode** that uses the same contracts, so the demo works anywhere. |
| `AI_RATE_LIMIT` | No | AI requests per visitor per 10 minutes (default 30). |

Copy `.env.example` to `.env.local` for local use. On Vercel, add the key as a **Sensitive** environment variable. It is used only by the server route `/api/ai` and is never sent to the browser.

## Demo sign-in (personas)

The landing page signs you in with one click. Each role's permissions are checked inside every action, not only by hiding buttons.

| Persona | Role | Lands on |
|---|---|---|
| Dana Whitfield | Institution administrator | Dashboard, reports, AI governance, audit, settings |
| Leah Okafor | Admissions officer | Admissions pipeline |
| Marcus Feld | Academic coordinator | Dashboard, timetable, progress alerts |
| Dr. Priya Raman | Lecturer (CS101, AI510) | Registers, marks, learning workspace |
| Owen Hartley | Finance officer | Fees & payments |
| Grace Nakamura | Student support (counsellor) | Support cases, including confidential wellbeing cases |
| Maya Fernandes | Student | Mobile student app (`/portal`) |
| Elena Fernandes | Parent / guardian | Parent portal (`/guardian`) |
| *(none)* | Prospective student | Public applicant site (`/apply`) |

## Guided scenarios

Open **Demo guide** (bottom right). Steps tick off automatically from real records, and **Go** switches persona and opens the right screen.

1. **From applicant to classroom (primary).** Ask the Admissions Assistant, then apply. Leah verifies the documents and makes an offer. The applicant accepts, Leah enrols them, and Marcus generates the cohort timetable. Priya takes the pending register and enters missing marks. Maya asks a cited learning question. Marcus reviews Jordan Pike's progress alert and approves an intervention.
2. **Exceptions and safeguards (alternate).** Resolve two seeded timetable clashes with verified AI proposals, and request documents for Kai Rahman's incomplete application (the offer button is blocked by rules). A fee question about a payment plan is routed to finance, and confidential wellbeing cases stay restricted.
3. **Manager-level report (alternate).** Dashboard, the KPI report with CSV export, and AI activity with full traces.

**Reset:** Demo guide → *Reset demo* (or Settings → *Reset demo data*). This reseeds the browser's sandbox from the deterministic seed.

## What's inside

| Area | Highlights |
|---|---|
| Dashboard | Admissions funnel, attendance trend, fee collection, at-risk students, today's classes, AI items awaiting approval, recent activity |
| Admissions | Kanban and table pipeline; rule-based completeness checklist; document verify/reject; offers blocked until every requirement is met; scholarships; enrolment creates the student, cohort place and invoices in one step |
| Applicant site | Programme explorer with course cards, Admissions Assistant, 5-step application wizard, status tracker, offer acceptance, document re-upload |
| Student records | Search and filters; profile, guardians, enrolment history, attendance, grades, fees, support (restricted), progress |
| Programmes | Course cards, modules, lecturers, approved and draft materials, cohorts, seats |
| Timetable | Weekly calendar by cohort, room or lecturer; conflict detection (room, lecturer, cohort, capacity); verified alternatives; one-click cohort generation; Timetable Assistant proposals with an *Apply* step |
| Attendance | Pending registers first; Present/Late/Absent/Excused with reasons; simulated guardian SMS on absence; trends; low-attendance list |
| Learning | Assignments with rubrics, submissions, grading with feedback, materials (only approved items are citable) |
| Assessments | Gradebook with weighted course grades and grade bands calculated in code, bulk mark entry with range validation, distribution, intervention flags, CSV |
| Fees | Invoices, balances and statuses from rules, manual payment recording (overpayment blocked), reminders, fee plans, Fee Support Assistant |
| Support | Case management with notes, assignment and status; confidential wellbeing records with audited restricted views; appointments |
| Student app | Mobile-first: next class, alerts, schedule, Learning Assistant with citations, tasks and submissions, grades, attendance, fees, help requests, bookings |
| Parent portal | Child's attendance, grades, fees, timetable and notices; contact form; Fee Support Assistant; no access to support records |
| Governance | AI assistants hub with contracts and a run log (trace, model, latency, tokens, cost, validation, feedback, approval); audit log; simulated outbox; white-label settings |

## AI assistants

| Assistant | Sees | Returns | Hands off to | Approval |
|---|---|---|---|---|
| Admissions | Approved catalogue; the application's rule-based checklist | answer, citations, next steps | Admissions officer | No (informational) |
| Student Learning | Approved materials for the selected course (drafts excluded) | answer, citations, optional study plan | Course lecturer | No |
| Academic Progress | Attendance, marks, submissions, overdue flag (no amounts) | summary, **risk (set by rules)**, interventions | Academic coordinator | **Yes** |
| Timetable | Slots, rooms, lecturers, cohorts; verified free placements | one proposal per conflict, chosen from verified options | Academic coordinator | **Yes** |
| Fee Support | Published fee plans; the signed-in student's own invoices | answer, citations | Finance officer (refunds, waivers, plans, disputes) | No |

**Contract, applied in both live and offline mode:**

- Output is structured JSON validated against a Zod schema (`src/lib/ai/agents.ts`).
- Citations are filtered to the sources actually supplied.
- Risk levels, eligibility and timetable validity are decided by backend rules (`src/lib/rules.ts`); the model can explain them but cannot change them.
- Every run is recorded with trace ID, model, latency, tokens, estimated cost, validation result and user feedback.
- Runs are labelled as suggestion, draft, completed or awaiting approval.
- Fallbacks cover a missing key, timeout, refusal, a rate limit, invalid output and network failure; each one switches to the deterministic answerer, labelled *Offline rules mode*.
- Live mode uses Claude Opus 5.5 with server-side refusal fallbacks enabled. Prompt configuration is in `src/lib/ai/agents.ts`.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). In short: a Next.js 15 (App Router) full-stack app. Each browser gets its own isolated, persisted sandbox seeded deterministically, so prospects never see each other's changes. The only server dependency is the AI route.

### Deviation from the blueprint stack

The blueprint suggests FastAPI and PostgreSQL. For a sales demo that has to stay up on a public URL, we used one Next.js deployment with a per-browser sandbox instead:

- zero database operations or cost
- instant reset
- no data shared between viewers
- one-click deploy

The domain model (UUIDs, `workspaceId`, timestamps, soft delete), RBAC checks inside actions, audit events and rule functions mirror the production design. The production build would move the store actions behind a FastAPI or Next API layer backed by Postgres with row-level tenant isolation.

## Data

The deterministic seed (`SEED = 20261213`, dates relative to today) covers:

- 6 programmes and 12 cohorts
- 14 courses and 10 rooms
- 75 students and 63 guardians
- 33 applications
- about 1,600 attendance records (varies slightly with the weekday)
- assignments, submissions and marks
- 300 invoices and about 155 payments
- 11 support cases (some confidential) and appointments
- notifications and audit history

Seeded exceptions drive the scenarios:

- two timetable clashes
- Kai Rahman's incomplete application
- Ivy Castillo below the minimum grade
- at-risk student Jordan Pike
- a pending CS101 register and two missing midterm marks

## Tests

```bash
npm test              # seed/rule unit tests + agent evaluation (125 cases) → docs/EVALUATION.md
npm run test:e2e      # Playwright: full guided story, every page per persona, permission checks
npm run typecheck
```

`test:e2e` uses Microsoft Edge by default (`PW_CHANNEL=chrome` to change). Set `E2E_BASE_URL` to test a deployed URL.

## Deploying to Vercel

1. Push this folder to its own Git repository and import it in Vercel. Framework: Next.js, no build settings needed.
2. Optional: add `ANTHROPIC_API_KEY` as a Sensitive environment variable to enable live AI.
3. Deploy. All pages are static except `/api/ai`.

## White-label

As Dana, open **Settings** to change:

- institution name and short name
- primary and accent colours, or a preset
- whether "EduPilot AI" appears under the logo

Changes apply across the console, student app, parent portal and applicant site.

## Known limitations (by design for a demo)

- Data lives in the visitor's browser (localStorage). Clearing site data resets it, and different browsers see different sandboxes.
- File uploads, email, SMS and online payments are simulated. Nothing leaves the sandbox.
- Demo sign-in has no passwords. Production would use SSO and server-side sessions.
- The AI rate limit is in-memory per server instance.
- Offline mode answers with deterministic keyword retrieval. It is safe and cited, but less fluent than live mode.

---

A NEXVYRA Labs industry demo.
